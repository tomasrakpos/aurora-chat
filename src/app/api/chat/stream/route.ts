import { requireAuth } from '@/server/auth/guard';
import { AppError, handleApiError, sanitizeErrorMessage } from '@/server/errors/app-error';
import { routeStreamingChat } from '@/server/ai/router';
import { encodeSseEvent } from '@/server/ai/stream';
import type { NormalizedMessageInput, NormalizedUsage } from '@/server/ai/types';
import { getAgent } from '@/server/agents/agent.service';
import { executeEnabledAgentTools } from '@/server/agents/tools-registry';
import {
  getConversation,
  touchConversation,
} from '@/server/conversations/conversation.service';
import { getFilesByIds, prepareFilesForAiPrompt } from '@/server/files/file.service';
import {
  createMessage,
  deleteMessageAndSubsequent,
  finalizeAssistantMessage,
  listMessages,
} from '@/server/messages/message.service';
import { listModelsForProvider } from '@/server/models/model.service';
import { computeTransparentCostUsd } from '@/server/providers/catalog';
import { enforceRateLimit } from '@/server/security/rate-limit';
import {
  classifyTaskIntent,
  getContextualStageMessage,
} from '@/server/status/task-status.service';
import { generateAndSaveSuggestions } from '@/server/suggestions/suggestion.service';
import { recordUsageTelemetry } from '@/server/usage/usage.service';
import { chatStreamRequestSchema } from '@/lib/validation/schemas';
import { deriveConversationTitle } from '@/lib/utils';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'chat');

    const body = chatStreamRequestSchema.parse(await request.json());
    const conversation = await getConversation(ctx, body.conversationId);

    // Verify selected model is not explicitly disabled on this provider
    const providerModels = await listModelsForProvider(ctx, body.providerId);
    const matchedModel = providerModels.find((m) => m.model_id === body.model);
    if (matchedModel && !matchedModel.is_enabled) {
      throw new AppError(
        'VALIDATION_ERROR',
        `Model "${body.model}" is disabled. Enable it in Provider Management before use.`,
        400,
      );
    }

    if (body.regenerateMessageId) {
      await deleteMessageAndSubsequent(ctx, body.regenerateMessageId);
    }

    const attachedFiles =
      body.fileIds.length > 0 ? await getFilesByIds(ctx, body.fileIds) : [];

    const hasPdf = attachedFiles.some(
      (f) => f.mime_type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    const hasDataFile = attachedFiles.some(
      (f) => f.name.toLowerCase().endsWith('.csv') || f.name.toLowerCase().endsWith('.json'),
    );

    const activeAgentId = body.agentId ?? conversation.agent_id;
    const activeAgent = activeAgentId ? await getAgent(ctx, activeAgentId).catch(() => null) : null;

    const intent = classifyTaskIntent(body.content, {
      hasFiles: attachedFiles.length > 0,
      hasPdf,
      hasDataFile,
      hasAgent: Boolean(activeAgent),
    });

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const startMs = Date.now();
        let assistantMsgId = '';
        let accumulatedText = '';
        let finalUsage: NormalizedUsage = {
          promptTokens: null,
          completionTokens: null,
          totalTokens: null,
        };

        const send = (evt: Parameters<typeof encodeSseEvent>[0]) => {
          try {
            controller.enqueue(encodeSseEvent(evt));
          } catch {
            // Stream closed
          }
        };

        try {
          // Stage 1: Understanding request
          send({
            type: 'task_status',
            stage: 'understanding',
            label: getContextualStageMessage(intent, 'understanding', body.locale),
            progress: 14,
          });

          // Save user message (unless resubmitting an already-edited message)
          let savedUserMsg = null;
          if (!body.skipUserInsert) {
            savedUserMsg = await createMessage(ctx, {
              conversationId: conversation.id,
              role: 'user',
              content: body.content,
              status: 'complete',
              metadata: {
                ...(attachedFiles.length > 0
                  ? {
                      attachments: attachedFiles.map((f) => ({
                        id: f.id,
                        name: f.name,
                        mime_type: f.mime_type,
                        size_bytes: f.size_bytes,
                      })),
                    }
                  : {}),
                ...(activeAgent ? { agent_id: activeAgent.id } : {}),
              },
            });
            send({ type: 'user_message', message: savedUserMsg });
          }

          // Stage 2: Document extraction (only emitted when files are attached!)
          if (attachedFiles.length > 0) {
            send({
              type: 'task_status',
              stage: 'document_extract',
              label: getContextualStageMessage(intent, 'document_extract', body.locale),
              progress: 30,
            });
          }

          // Stage 3: Context assembly
          send({
            type: 'task_status',
            stage: 'context_prepare',
            label: getContextualStageMessage(intent, 'context_prepare', body.locale),
            progress: 45,
          });

          const history = await listMessages(ctx, conversation.id, { limit: 30 });
          const promptMessages: NormalizedMessageInput[] = [];

          if (activeAgent) {
            const systemParts = [
              `You are "${activeAgent.name}".`,
              activeAgent.system_instructions,
            ].filter(Boolean);

            if (activeAgent.tools.length > 0) {
              const toolResults = executeEnabledAgentTools(activeAgent.tools, {
                task: body.content,
                agent: activeAgent,
                files: attachedFiles,
              });
              if (toolResults.length > 0) {
                systemParts.push(
                  toolResults.map((t) => `[Tool: ${t.toolName}]\n${t.output}`).join('\n\n'),
                );
              }
            }

            if (systemParts.length > 0) {
              promptMessages.push({ role: 'system', content: systemParts.join('\n\n') });
            }
          }

          const shouldIncludeHistory = !activeAgent || activeAgent.memory_setting === 'conversation';
          const priorMessages = shouldIncludeHistory ? history : history.slice(-1);

          const { documentContextBlock, images } = prepareFilesForAiPrompt(attachedFiles);

          priorMessages.forEach((m, index) => {
            if (m.role !== 'user' && m.role !== 'assistant') return;
            const isLatestUserTurn = index === priorMessages.length - 1 && m.role === 'user';
            if (isLatestUserTurn && (documentContextBlock || images.length > 0)) {
              promptMessages.push({
                role: 'user',
                content: documentContextBlock
                  ? `${documentContextBlock}\n\nUser Request:\n${m.content}`
                  : m.content,
                ...(images.length > 0 ? { images } : {}),
              });
            } else {
              promptMessages.push({ role: m.role, content: m.content });
            }
          });

          if (promptMessages.filter((m) => m.role !== 'system').length === 0) {
            promptMessages.push({
              role: 'user',
              content: documentContextBlock
                ? `${documentContextBlock}\n\nUser Request:\n${body.content}`
                : body.content,
              ...(images.length > 0 ? { images } : {}),
            });
          }

          // Create streaming assistant placeholder in DB so browser refresh preserves turn
          const placeholderAssistant = await createMessage(ctx, {
            conversationId: conversation.id,
            role: 'assistant',
            content: '',
            providerId: body.providerId,
            model: body.model,
            status: 'streaming',
            metadata: activeAgent ? { agent_id: activeAgent.id } : {},
          });
          assistantMsgId = placeholderAssistant.id;

          send({
            type: 'assistant_start',
            messageId: assistantMsgId,
            model: body.model,
            providerId: body.providerId,
          });

          // Stage 4: Provider dispatch
          send({
            type: 'task_status',
            stage: 'model_connect',
            label: getContextualStageMessage(intent, 'model_connect', body.locale),
            progress: 62,
          });

          let announcedSynthesizing = false;

          for await (const chunk of routeStreamingChat({
            ctx,
            providerId: body.providerId,
            model: body.model,
            messages: promptMessages,
            temperature: body.temperature ?? activeAgent?.temperature,
            maxTokens: body.maxTokens ?? activeAgent?.max_tokens,
            topP: body.topP,
            signal: request.signal,
          })) {
            if (chunk.type === 'delta') {
              if (!announcedSynthesizing) {
                announcedSynthesizing = true;
                send({
                  type: 'task_status',
                  stage: 'synthesizing',
                  label: getContextualStageMessage(intent, 'synthesizing', body.locale),
                  progress: 80,
                });
              }
              accumulatedText += chunk.text;
              send({ type: 'delta', text: chunk.text });
            } else if (chunk.type === 'usage') {
              finalUsage = chunk.usage;
            }
          }

          // Stage 5: Persisting result
          send({
            type: 'task_status',
            stage: 'persisting',
            label: getContextualStageMessage(intent, 'persisting', body.locale),
            progress: 94,
          });

          const durationMs = Date.now() - startMs;
          const finalized = await finalizeAssistantMessage(ctx, assistantMsgId, {
            content: accumulatedText,
            status: 'complete',
            promptTokens: finalUsage.promptTokens,
            completionTokens: finalUsage.completionTokens,
            durationMs,
          });

          const newTitle =
            conversation.title === 'New conversation' || conversation.title === 'گفتگوی جدید'
              ? deriveConversationTitle(body.content)
              : undefined;
          await touchConversation(ctx, conversation.id, newTitle);

          const estimatedCostUsd = computeTransparentCostUsd(
            body.model,
            finalUsage.promptTokens,
            finalUsage.completionTokens,
            matchedModel
              ? {
                  isFree: matchedModel.is_free,
                  inputCostPer1M: matchedModel.capabilities.inputCostPer1M,
                  outputCostPer1M: matchedModel.capabilities.outputCostPer1M,
                }
              : undefined,
          );

          await recordUsageTelemetry(ctx, {
            providerId: body.providerId,
            model: body.model,
            conversationId: conversation.id,
            promptTokens: finalUsage.promptTokens,
            completionTokens: finalUsage.completionTokens,
            totalTokens: finalUsage.totalTokens,
            durationMs,
            status: 'success',
          });

          send({
            type: 'usage',
            usage: finalUsage,
            durationMs,
            estimatedCostUsd,
          });

          const suggestions = await generateAndSaveSuggestions(ctx, {
            conversationId: conversation.id,
            userPrompt: body.content,
            hasFiles: attachedFiles.length > 0,
            hasPdf,
            hasDataFile,
            hasAgent: Boolean(activeAgent),
            locale: body.locale,
          });

          if (suggestions.length > 0) {
            send({ type: 'suggestions', items: suggestions });
          }

          send({
            type: 'task_status',
            stage: 'ready',
            label: getContextualStageMessage(intent, 'ready', body.locale),
            progress: 100,
          });

          send({
            type: 'done',
            message: finalized ?? {
              ...placeholderAssistant,
              content: accumulatedText,
              status: 'complete',
              prompt_tokens: finalUsage.promptTokens,
              completion_tokens: finalUsage.completionTokens,
              duration_ms: durationMs,
            },
            ...(newTitle ? { conversationTitle: newTitle } : {}),
          });
        } catch (err) {
          const durationMs = Date.now() - startMs;
          const isAborted =
            request.signal.aborted || (err instanceof Error && err.name === 'AbortError');

          if (isAborted) {
            if (assistantMsgId) {
              await finalizeAssistantMessage(ctx, assistantMsgId, {
                content: accumulatedText || '[Cancelled by user]',
                status: 'cancelled',
                durationMs,
              });
            }
            await recordUsageTelemetry(ctx, {
              providerId: body.providerId,
              model: body.model,
              conversationId: conversation.id,
              durationMs,
              status: 'cancelled',
            });
          } else {
            const cleanMessage = sanitizeErrorMessage(err);
            const code = err instanceof AppError ? err.code : 'PROVIDER_ERROR';
            if (assistantMsgId) {
              await finalizeAssistantMessage(ctx, assistantMsgId, {
                content: accumulatedText,
                status: 'error',
                durationMs,
                metadata: { error: cleanMessage },
              });
            }
            await recordUsageTelemetry(ctx, {
              providerId: body.providerId,
              model: body.model,
              conversationId: conversation.id,
              durationMs,
              status: 'error',
            });
            send({ type: 'error', code, message: cleanMessage });
          }
        } finally {
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    return handleApiError(err, 'POST /api/chat/stream');
  }
}

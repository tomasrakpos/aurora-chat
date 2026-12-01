import { z } from 'zod';
import { requireUser, sseEncode, sseHeaders, jsonError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { streamChat, ProviderError } from '@/lib/routing';
import { loadCredential, writeAuditLog } from '@/lib/credentials';
import { detectIntent } from '@/lib/status';
import { generateSuggestions } from '@/lib/suggestions';
import { estimateCostUsd } from '@/lib/usage';
import type { ChatMessage } from '@/lib/types';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  conversation_id: z.string().uuid(),
  content: z.string().trim().max(32_000).optional(),
  provider_id: z.string().uuid().nullable().optional(),
  model: z.string().trim().max(200).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(1).max(200_000).optional(),
  file_ids: z.array(z.string().uuid()).max(5).optional(),
  regenerate: z.boolean().optional()
});

const BASE_SYSTEM =
  'You are Aurora, an enterprise AI assistant. Be precise, structured and honest. Use Markdown. If you do not know something, say so instead of inventing it. When the user writes Persian, reply in Persian.';

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const rl = rateLimit(`chat:${user.id}`, 30, 60_000);
  if (!rl.ok) return jsonError(`Rate limit exceeded — try again in ${rl.retryAfterSeconds}s`, 429);

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch (err: any) {
    const first = err?.issues?.[0];
    return jsonError(first ? `${first.path.join('.')}: ${first.message}` : 'Invalid request body', 422);
  }

  const isRegenerate = parsed.regenerate === true;
  if (!isRegenerate && !parsed.content?.trim() && (parsed.file_ids?.length ?? 0) === 0) {
    return jsonError('A message or at least one attached file is required', 400);
  }

  // ---- Load conversation (RLS enforces workspace membership) ----
  const { data: conversation, error: convError } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', parsed.conversation_id)
    .maybeSingle();
  if (convError) return jsonError(convError.message, 500);
  if (!conversation) return jsonError('Conversation not found', 404);

  // ---- Resolve provider: explicit → workspace default → user default ----
  let providerId = parsed.provider_id ?? null;
  if (!providerId) {
    const { data: ws } = await supabase
      .from('workspaces')
      .select('default_provider_id')
      .eq('id', conversation.workspace_id)
      .maybeSingle();
    providerId = ws?.default_provider_id ?? null;
  }
  if (!providerId) {
    const { data: settings } = await supabase
      .from('user_settings')
      .select('default_provider_id')
      .eq('user_id', user.id)
      .maybeSingle();
    providerId = settings?.default_provider_id ?? null;
  }

  const { data: provider } = providerId
    ? await supabase.from('providers').select('*').eq('id', providerId).maybeSingle()
    : { data: null };

  // ---- Regenerate: find last user message; drop trailing assistant messages ----
  let userMessageId: string | null = null;
  let userContent: string | null = null;

  const { data: priorMessages } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversation.id)
    .order('created_at', { ascending: true });

  const history = (priorMessages ?? []).filter((m) => m.status === 'complete' || m.role === 'user');

  if (isRegenerate) {
    const lastUser = [...history].reverse().find((m) => m.role === 'user');
    if (!lastUser) return jsonError('Nothing to regenerate — no user message found', 400);
    userMessageId = lastUser.id;
    userContent = lastUser.content;
    const lastUserTime = lastUser.created_at;
    await supabase
      .from('messages')
      .delete()
      .eq('conversation_id', conversation.id)
      .eq('role', 'assistant')
      .gt('created_at', lastUserTime);
  } else {
    userContent = parsed.content?.trim() ?? (parsed.file_ids?.length ? 'Please analyze the attached file(s).' : '');
  }

  if (!provider) {
    return jsonError(
      'No AI provider configured. Open Providers and connect one, or set a workspace default.',
      400,
      { code: 'NO_PROVIDER' }
    );
  }
  if (!provider.is_enabled) {
    return jsonError(`Provider "${provider.name}" is disabled. Enable it in Providers to use it.`, 400, { code: 'PROVIDER_DISABLED' });
  }

  let apiKey: string | null = null;
  try {
    apiKey = await loadCredential(provider.id);
  } catch (err) {
    return jsonError((err as Error).message, 500);
  }
  const metaNeedsKey = provider.type !== 'ollama' && provider.type !== 'custom';
  if (!apiKey && metaNeedsKey) {
    return jsonError(`Provider "${provider.name}" has no API key stored. Add one in Providers.`, 400, { code: 'NO_CREDENTIAL' });
  }

  const model = parsed.model ?? provider.default_model;
  if (!model) {
    return jsonError(`Provider "${provider.name}" has no default model. Choose a model in the composer or set one in Providers.`, 400, { code: 'NO_MODEL' });
  }

  // Server-side enforcement: a model the user has disabled (e.g. a paid model
  // left at the default) must not be reachable through the API either.
  const { data: modelRow } = await supabase
    .from('models')
    .select('is_enabled')
    .eq('provider_id', provider.id)
    .eq('model_id', model)
    .maybeSingle();
  if (modelRow && !modelRow.is_enabled) {
    return jsonError(
      `Model "${model}" is disabled. Enable it in Providers — paid models are disabled by default.`,
      400,
      { code: 'MODEL_DISABLED' }
    );
  }

  // ---- Agent personality, if the conversation is bound to one ----
  let systemPrompt = BASE_SYSTEM;
  const agentId = conversation.agent_id as string | null;
  if (agentId) {
    const { data: agent } = await supabase.from('agents').select('name, system_instructions').eq('id', agentId).maybeSingle();
    if (agent?.system_instructions?.trim()) {
      systemPrompt = `You are ${agent.name}, an agent operating inside Aurora Workspace.\n\n${agent.system_instructions.trim()}`;
    }
  }

  // ---- Attached files: inject extracted text as grounding context ----
  const attachedFileIds = parsed.file_ids ?? [];
  let fileContext = '';
  const attachedNames: string[] = [];
  if (attachedFileIds.length > 0) {
    const { data: files } = await supabase
      .from('files')
      .select('id, name, extracted_text, mime_type')
      .in('id', attachedFileIds)
      .eq('user_id', user.id);
    for (const f of files ?? []) {
      attachedNames.push(f.name);
      if (f.extracted_text) {
        fileContext += `\n\n--- Attached file: ${f.name} ---\n${f.extracted_text.slice(0, 20_000)}\n--- End of ${f.name} ---`;
      } else {
        fileContext += `\n\n--- Attached file: ${f.name} (${f.mime_type}) — no extractable text; it is a binary/image. Do not invent its contents. ---`;
      }
    }
    if (fileContext) {
      systemPrompt += `\n\nThe user attached the following file(s). Ground your answer strictly in their contents where provided.${fileContext}`;
    }
  }

  // ---- Persist the user message now ----
  if (!isRegenerate && userContent !== null) {
    const { data: inserted, error: insertError } = await supabase
      .from('messages')
      .insert({ conversation_id: conversation.id, role: 'user', content: userContent, status: 'complete', metadata: { file_ids: attachedFileIds, file_names: attachedNames } })
      .select('id')
      .single();
    if (insertError) return jsonError(`Failed to save your message: ${insertError.message}`, 500);
    userMessageId = inserted.id;
  }

  // Auto-title a brand-new conversation from the first prompt.
  if (conversation.title === 'New conversation' && userContent) {
    const title = userContent.replace(/\s+/g, ' ').slice(0, 64);
    await supabase.from('conversations').update({ title, updated_at: new Date().toISOString() }).eq('id', conversation.id);
  }

  // ---- Build the model message list ----
  const prior = history.filter((m) => m.role === 'user' || m.role === 'assistant');
  const modelMessages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...prior.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
  ];
  if (!isRegenerate && userContent) {
    // The freshly inserted user message is already in `prior`? No — it was
    // inserted after `priorMessages` was read, so append it now.
    modelMessages.push({ role: 'user', content: userContent });
  }

  const intent = detectIntent(userContent ?? '');
  const startedAt = Date.now();

  // ---- Assistant placeholder (keeps ordering + refresh-safe persistence) ----
  const { data: assistantRow, error: assistantInsertError } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversation.id,
      role: 'assistant',
      content: '',
      status: 'streaming',
      provider_id: provider.id,
      model,
      metadata: {}
    })
    .select('id, created_at')
    .single();
  if (assistantInsertError) return jsonError('Failed to create the assistant message', 500);

  const userId = user.id;
  const userLastText = userContent ?? '';

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(sseEncode(event, data)));
        } catch {
          /* client disconnected */
        }
      };

      send('status', { stage: intent.stages[0] });
      send('status', { stage: `Contacting ${provider.name}…` });

      let fullText = '';
      let usage: { promptTokens?: number; completionTokens?: number; totalTokens?: number } | undefined;

      try {
        const result = await streamChat(
          {
            provider,
            apiKey,
            model,
            messages: modelMessages,
            temperature: parsed.temperature,
            maxTokens: parsed.max_tokens ?? 4096,
            signal: request.signal
          },
          (evt) => {
            if (evt.type === 'delta') {
              if (fullText.length === 0) send('status', { stage: 'Streaming response…' });
              fullText += evt.content;
              send('token', { content: evt.content });
            }
          }
        );
        fullText = result.text;
        usage = result.usage;
        send('status', { stage: 'Saving your conversation…' });
      } catch (err) {
        const isCancel = err instanceof ProviderError && !err.retryable && /cancel/i.test(err.message);
        const message = (err as Error).message;
        const finalStatus = isCancel ? 'cancelled' : 'error';
        await supabase
          .from('messages')
          .update({ content: fullText, status: finalStatus, duration_ms: Date.now() - startedAt })
          .eq('id', assistantRow.id);
        await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversation.id);
        await writeAuditLog(userId, isCancel ? 'chat.cancelled' : 'chat.failed', conversation.id, { provider_id: provider.id, model, error: message });
        send('error', { message, cancelled: isCancel });
        controller.close();
        return;
      }

      const durationMs = Date.now() - startedAt;
      const cost = estimateCostUsd(model, usage);

      await supabase
        .from('messages')
        .update({
          content: fullText,
          status: 'complete',
          prompt_tokens: usage?.promptTokens ?? null,
          completion_tokens: usage?.completionTokens ?? null,
          duration_ms: durationMs,
          metadata: usage ? { usage_total_tokens: usage.totalTokens ?? null } : {}
        })
        .eq('id', assistantRow.id);

      await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversation.id);

      await supabase.from('usage_records').insert({
        user_id: userId,
        provider_id: provider.id,
        model,
        conversation_id: conversation.id,
        prompt_tokens: usage?.promptTokens ?? null,
        completion_tokens: usage?.completionTokens ?? null,
        total_tokens: usage?.totalTokens ?? null,
        estimated_cost_usd: cost,
        duration_ms: durationMs,
        status: 'success'
      });
      await writeAuditLog(userId, 'chat.completed', conversation.id, { provider_id: provider.id, model });

      const { data: hasAgents } = await supabase.from('agents').select('id').eq('user_id', userId).limit(1);
      const suggestions = generateSuggestions({
        lastUserMessage: userLastText,
        lastAssistantMessage: fullText,
        hasFiles: attachedFileIds.length > 0,
        hasAgents: (hasAgents?.length ?? 0) > 0,
        hasEnabledProviders: true,
        fileNames: attachedNames
      });

      send('done', {
        message_id: assistantRow.id,
        content: fullText,
        usage: usage ?? null,
        duration_ms: durationMs,
        suggestions
      });
      controller.close();
    }
  });

  return new Response(stream, { headers: sseHeaders() });
}

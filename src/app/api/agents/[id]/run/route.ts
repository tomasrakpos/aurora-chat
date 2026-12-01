import { z } from 'zod';
import { requireUser, sseEncode, sseHeaders, jsonError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { completeChat, streamChat, ProviderError } from '@/lib/routing';
import { loadCredential, writeAuditLog } from '@/lib/credentials';
import { detectIntent, executionStageLabel } from '@/lib/status';
import { estimateCostUsd } from '@/lib/usage';
import type { ChatMessage, ExecutionStatus } from '@/lib/types';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  task: z.string().trim().min(3).max(8_000),
  conversation_id: z.string().uuid().nullable().optional()
});

const TOOL_DEFS: Record<string, { label: string; instruction: string }> = {
  deep_analysis: {
    label: 'Deep analysis pass',
    instruction: 'After drafting, perform a critical-review pass: find flaws, missing cases and contradictions, then produce the corrected final answer.'
  },
  structured_output: {
    label: 'Structured JSON output',
    instruction: 'Produce the final output as strict, valid JSON only.'
  },
  summarize: {
    label: 'Executive summary',
    instruction: 'Deliver the final answer as a concise executive summary: context, findings, recommendations.'
  },
  code: {
    label: 'Code specialist',
    instruction: 'Approach the task as a senior software engineer: correct, idiomatic, production-grade code with brief rationale.'
  }
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id: agentId } = await params;

  const rl = rateLimit(`agent-run:${user.id}`, 8, 60_000);
  if (!rl.ok) return jsonError('Execution rate limit — wait a minute and retry', 429);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch (err: any) {
    const first = err?.issues?.[0];
    return jsonError(first ? `${first.path.join('.')}: ${first.message}` : 'Invalid request body', 422);
  }

  const { data: agent } = await supabase.from('agents').select('*').eq('id', agentId).maybeSingle();
  if (!agent) return jsonError('Agent not found', 404);
  if (agent.status !== 'active') return jsonError('This agent is paused. Activate it before running.', 400);

  // Resolve provider: agent preference → user setting default
  let providerId = agent.provider_id as string | null;
  if (!providerId) {
    const { data: settings } = await supabase.from('user_settings').select('default_provider_id').eq('user_id', user.id).maybeSingle();
    providerId = settings?.default_provider_id ?? null;
  }
  if (!providerId) return jsonError('The agent has no provider. Assign one in the agent settings.', 400, { code: 'NO_PROVIDER' });

  const { data: provider } = await supabase.from('providers').select('*').eq('id', providerId).maybeSingle();
  if (!provider) return jsonError('The agent’s provider no longer exists', 400, { code: 'NO_PROVIDER' });
  if (!provider.is_enabled) return jsonError(`Provider "${provider.name}" is disabled`, 400, { code: 'PROVIDER_DISABLED' });

  const model = agent.model ?? provider.default_model;
  if (!model) return jsonError('No model resolved for this agent. Set one in the agent settings.', 400, { code: 'NO_MODEL' });

  let apiKey: string | null = null;
  try {
    apiKey = await loadCredential(provider.id);
  } catch (err) {
    return jsonError((err as Error).message, 500);
  }
  if (!apiKey && provider.type !== 'ollama' && provider.type !== 'custom') {
    return jsonError(`Provider "${provider.name}" has no API key stored`, 400, { code: 'NO_CREDENTIAL' });
  }

  // Knowledge sources: file IDs attached to the agent.
  const knowledgeIds: string[] = Array.isArray(agent.knowledge) ? agent.knowledge : [];
  let knowledgeContext = '';
  if (knowledgeIds.length > 0) {
    const { data: files } = await supabase
      .from('files')
      .select('name, extracted_text')
      .in('id', knowledgeIds)
      .eq('user_id', user.id);
    for (const f of files ?? []) {
      if (f.extracted_text) {
        knowledgeContext += `\n\nKnowledge source — ${f.name}:\n${f.extracted_text.slice(0, 15_000)}`;
      }
    }
  }

  // ---- Create execution row ----
  const { data: execution, error: execError } = await supabase
    .from('agent_executions')
    .insert({
      agent_id: agent.id,
      user_id: user.id,
      workspace_id: agent.workspace_id,
      conversation_id: body.conversation_id ?? null,
      task: body.task,
      status: 'queued',
      current_step: 'Queued for execution',
      progress: 0,
      started_at: new Date().toISOString()
    })
    .select()
    .single();
  if (execError || !execution) return jsonError('Failed to create execution', 500);

  const intent = detectIntent(body.task);
  const executionId = execution.id as string;
  const userId = user.id;
  const userSignal = request.signal;

  const agentSystem = agent.system_instructions?.trim()
    ? `You are ${agent.name}, an agent inside Aurora Workspace.\n\n${agent.system_instructions.trim()}`
    : `You are ${agent.name}, an agent inside Aurora Workspace.`;

  const toolAddenda = (Array.isArray(agent.tools) ? (agent.tools as string[]) : [])
    .map((t) => TOOL_DEFS[t]?.instruction)
    .filter(Boolean)
    .join('\n');

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let seq = 0;
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(sseEncode(event, data)));
        } catch {
          /* client disconnected */
        }
      };

      const persistEvent = async (type: string, label: string, detail?: string | null) => {
        seq += 1;
        const row = { execution_id: executionId, seq, type, label, detail: detail ?? null };
        await supabase.from('execution_events').insert(row);
        send('event', { ...row, created_at: new Date().toISOString() });
      };

      // Cancellation check: reads the persisted status (a cancel request may have landed).
      const currentStatus = async (): Promise<ExecutionStatus> => {
        const { data } = await supabase.from('agent_executions').select('status').eq('id', executionId).maybeSingle();
        return (data?.status ?? 'executing') as ExecutionStatus;
      };
      const isCancelled = async () => {
        if (userSignal.aborted) return true;
        return (await currentStatus()) === 'cancelled';
      };

      const usageTotals = { prompt: 0, completion: 0, total: 0 };
      const accumulate = (u?: { promptTokens?: number; completionTokens?: number; totalTokens?: number }) => {
        usageTotals.prompt += u?.promptTokens ?? 0;
        usageTotals.completion += u?.completionTokens ?? 0;
        usageTotals.total += u?.totalTokens ?? 0;
      };

      const baseMessages: ChatMessage[] = [
        { role: 'system', content: `${agentSystem}\n\n${toolAddenda}${knowledgeContext ? `\n\n${knowledgeContext}` : ''}`.trim() }
      ];

      const fail = async (message: string) => {
        await supabase
          .from('agent_executions')
          .update({ status: 'failed', error: message.slice(0, 1000), completed_at: new Date().toISOString(), progress: 100 })
          .eq('id', executionId);
        await persistEvent('error', 'Execution failed', message);
        await writeAuditLog(userId, 'agent.execution_failed', executionId, { agent_id: agentId, error: message });
        send('error', { message });
        send('execution', { id: executionId, status: 'failed' });
        controller.close();
      };

      const cancel = async () => {
        await supabase
          .from('agent_executions')
          .update({ status: 'cancelled', completed_at: new Date().toISOString() })
          .eq('id', executionId);
        await persistEvent('status', 'Execution cancelled');
        send('execution', { id: executionId, status: 'cancelled' });
        controller.close();
      };

      try {
        send('execution', { id: executionId, status: 'queued' });
        await persistEvent('status', executionStageLabel('queued', intent) ?? 'Queued');

        // ---- initializing ----
        await supabase.from('agent_executions').update({ status: 'initializing', progress: 10, current_step: `${intent.stages[0]}…` }).eq('id', executionId);
        send('status', { status: 'initializing', step: `${intent.stages[0]}…`, progress: 10 });
        await persistEvent('status', `${intent.stages[0]}…`);
        if (await isCancelled()) return cancel();

        // ---- planning ----
        await supabase.from('agent_executions').update({ status: 'planning', progress: 25, current_step: 'Designing an execution plan…' }).eq('id', executionId);
        send('status', { status: 'planning', step: 'Designing an execution plan…', progress: 25 });

        let steps: string[] = [];
        try {
          const planRes = await completeChat({
            provider,
            apiKey,
            model,
            messages: [
              { role: 'system', content: 'You are an execution planner for an AI agent. Given a task, output ONLY a JSON object of shape {"steps": string[]} with 2 to 5 short, concrete steps. No prose, no markdown fences.' },
              { role: 'user', content: `Task: ${body.task}` }
            ],
            temperature: 0.2,
            maxTokens: 600,
            signal: userSignal
          });
          accumulate(planRes.usage);
          const match = planRes.text.match(/\{[\s\S]*\}/);
          const parsedPlan = match ? JSON.parse(match[0]) : null;
          if (parsedPlan && Array.isArray(parsedPlan.steps) && parsedPlan.steps.length > 0) {
            steps = parsedPlan.steps.slice(0, 5).map((s: unknown) => String(s).slice(0, 300));
          }
        } catch (err) {
          // Planning failure is fatal-ish: surface it. A bad plan JSON falls back to direct execution below.
          if (err instanceof ProviderError && /cancel/i.test(err.message)) return cancel();
          throw err;
        }
        if (steps.length === 0) steps = [body.task];

        await persistEvent('plan', 'Execution plan', steps.map((s, i) => `${i + 1}. ${s}`).join('\n'));
        send('plan', { steps });
        if (await isCancelled()) return cancel();

        // ---- executing: run each step ----
        const stepResults: string[] = [];
        for (let i = 0; i < steps.length; i += 1) {
          if (await isCancelled()) return cancel();
          const stepLabel = steps[i];
          const progress = 30 + Math.round(((i + 1) / steps.length) * 45);

          await supabase.from('agent_executions').update({ status: 'executing', progress, current_step: stepLabel }).eq('id', executionId);
          send('status', { status: 'executing', step: `Step ${i + 1}/${steps.length} — ${stepLabel}`, progress });
          await persistEvent('step', `Step ${i + 1}/${steps.length}: ${stepLabel}`);

          const stepRes = await completeChat({
            provider,
            apiKey,
            model,
            messages: [
              ...baseMessages,
              { role: 'user', content: `Overall task: ${body.task}\n\nWork on ONLY this step: ${stepLabel}\n\nReturn a focused, high-quality result for this step.` }
            ],
            temperature: agent.temperature,
            maxTokens: Math.min(agent.max_tokens, 2048),
            signal: userSignal
          });
          accumulate(stepRes.usage);
          stepResults.push(`### Step ${i + 1}: ${stepLabel}\n${stepRes.text}`);
        }

        // ---- optional deep analysis tool ----
        const tools: string[] = Array.isArray(agent.tools) ? agent.tools : [];
        if (tools.includes('deep_analysis')) {
          if (await isCancelled()) return cancel();
          await supabase.from('agent_executions').update({ status: 'using_tool', progress: 80, current_step: TOOL_DEFS.deep_analysis.label }).eq('id', executionId);
          send('status', { status: 'using_tool', step: TOOL_DEFS.deep_analysis.label, progress: 80 });
          await persistEvent('tool_call', TOOL_DEFS.deep_analysis.label);

          const review = await completeChat({
            provider,
            apiKey,
            model,
            messages: [
              ...baseMessages,
              { role: 'user', content: `Task: ${body.task}\n\nDraft results:\n${stepResults.join('\n\n')}\n\nCritique the draft: list the concrete flaws, then give the corrected guidance. Be brief and concrete.` }
            ],
            temperature: 0.3,
            maxTokens: 1200,
            signal: userSignal
          });
          accumulate(review.usage);
          stepResults.push(`### Critical review\n${review.text}`);
          await persistEvent('tool_result', TOOL_DEFS.deep_analysis.label, 'Critical review completed');
        }

        // ---- processing: streamed final synthesis ----
        if (await isCancelled()) return cancel();
        await supabase.from('agent_executions').update({ status: 'processing', progress: 88, current_step: 'Composing the final result…' }).eq('id', executionId);
        send('status', { status: 'processing', step: 'Composing the final result…', progress: 88 });
        await persistEvent('status', 'Composing the final result…');

        const synthesisMessages: ChatMessage[] = [
          ...baseMessages,
          { role: 'user', content: `Task: ${body.task}\n\nStep results:\n${stepResults.join('\n\n')}\n\nWrite the final answer for the task. Integrate everything — do not repeat the step scaffolding, just deliver the finished work.` }
        ];

        let finalText = '';
        const synthUsage = await streamChat(
          {
            provider,
            apiKey,
            model,
            messages: synthesisMessages,
            temperature: agent.temperature,
            maxTokens: agent.max_tokens,
            signal: userSignal
          },
          (evt) => {
            if (evt.type === 'delta') {
              finalText += evt.content;
              send('token', { content: evt.content });
            }
          }
        );
        accumulate(synthUsage.usage);

        // ---- complete ----
        const cost = estimateCostUsd(model, { promptTokens: usageTotals.prompt, completionTokens: usageTotals.completion });

        await supabase
          .from('agent_executions')
          .update({
            status: 'completed',
            progress: 100,
            current_step: 'Completed',
            result: finalText,
            completed_at: new Date().toISOString()
          })
          .eq('id', executionId);
        await persistEvent('complete', 'Execution completed', `Total tokens: ${usageTotals.total}`);

        await supabase.from('usage_records').insert({
          user_id: userId,
          provider_id: provider.id,
          model,
          conversation_id: body.conversation_id ?? null,
          execution_id: executionId,
          prompt_tokens: usageTotals.prompt || null,
          completion_tokens: usageTotals.completion || null,
          total_tokens: usageTotals.total || null,
          estimated_cost_usd: cost,
          status: 'success'
        });
        await writeAuditLog(userId, 'agent.execution_completed', executionId, { agent_id: agentId, total_tokens: usageTotals.total });

        // If bound to a conversation, drop the final result into it.
        if (body.conversation_id) {
          await supabase.from('messages').insert({
            conversation_id: body.conversation_id,
            role: 'assistant',
            content: finalText,
            status: 'complete',
            provider_id: provider.id,
            model,
            metadata: { execution_id: executionId }
          });
          await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', body.conversation_id);
        }

        send('done', { id: executionId, result: finalText, usage: usageTotals });
        send('execution', { id: executionId, status: 'completed' });
        controller.close();
      } catch (err) {
        const isCancel = err instanceof ProviderError && /cancel/i.test(err.message);
        if (isCancel) return cancel();
        const message = (err as Error).message ?? 'Execution failed';
        await fail(message);
      }
    }
  });

  return new Response(stream, { headers: sseHeaders() });
}

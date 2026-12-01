import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError, sanitizeErrorMessage } from '@/server/errors/app-error';
import { getAgent } from '@/server/agents/agent.service';
import { executeEnabledAgentTools } from '@/server/agents/tools-registry';
import { routeNonStreamingChat } from '@/server/ai/router';
import { getFilesByIds, prepareFilesForAiPrompt } from '@/server/files/file.service';
import { listMessages } from '@/server/messages/message.service';
import { listProviders } from '@/server/providers/provider.service';
import { recordUsageTelemetry } from '@/server/usage/usage.service';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type {
  AgentExecutionRecord,
  ExecutionEventRecord,
  ExecutionLifecycleStatus,
  Locale,
} from '@/types/domain';
import type { NormalizedMessageInput } from '@/server/ai/types';

const activeExecutionControllers = new Map<string, AbortController>();

function mapExecutionRow(
  row: Record<string, unknown>,
  events?: ExecutionEventRecord[],
): AgentExecutionRecord {
  return {
    id: String(row.id),
    agent_id: String(row.agent_id),
    user_id: String(row.user_id),
    workspace_id: row.workspace_id ? String(row.workspace_id) : null,
    conversation_id: row.conversation_id ? String(row.conversation_id) : null,
    task: String(row.task),
    status: row.status as ExecutionLifecycleStatus,
    current_step: row.current_step ? String(row.current_step) : null,
    progress: typeof row.progress === 'number' ? row.progress : 0,
    result: row.result ? String(row.result) : null,
    error: row.error ? String(row.error) : null,
    started_at: row.started_at ? String(row.started_at) : null,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    created_at: String(row.created_at),
    ...(events ? { events } : {}),
  };
}

async function appendExecutionState(
  ctx: AuthenticatedContext,
  executionId: string,
  seq: number,
  patch: {
    status: ExecutionLifecycleStatus;
    currentStep: string;
    progress: number;
    eventType: ExecutionEventRecord['type'];
    detail?: string | null;
    result?: string | null;
    error?: string | null;
    startedAt?: string;
    completedAt?: string;
  },
): Promise<void> {
  const dbClient = ctx.admin ?? ctx.supabase;

  if (ctx.mode === 'supabase' && dbClient) {
    const execUpdate: Record<string, unknown> = {
      status: patch.status,
      current_step: patch.currentStep,
      progress: patch.progress,
    };
    if (patch.result !== undefined) execUpdate.result = patch.result;
    if (patch.error !== undefined) execUpdate.error = patch.error;
    if (patch.startedAt) execUpdate.started_at = patch.startedAt;
    if (patch.completedAt) execUpdate.completed_at = patch.completedAt;

    await dbClient.from('agent_executions').update(execUpdate).eq('id', executionId);
    await dbClient.from('execution_events').insert({
      execution_id: executionId,
      seq,
      type: patch.eventType,
      label: patch.currentStep,
      detail: patch.detail ?? null,
    });
    return;
  }

  const db = readLocalDb();
  const exec = db.agent_executions.find((e) => e.id === executionId);
  if (exec) {
    exec.status = patch.status;
    exec.current_step = patch.currentStep;
    exec.progress = patch.progress;
    if (patch.result !== undefined) exec.result = patch.result;
    if (patch.error !== undefined) exec.error = patch.error;
    if (patch.startedAt) exec.started_at = patch.startedAt;
    if (patch.completedAt) exec.completed_at = patch.completedAt;
  }
  db.execution_events.push({
    id: crypto.randomUUID(),
    execution_id: executionId,
    seq,
    type: patch.eventType,
    label: patch.currentStep,
    detail: patch.detail ?? null,
    created_at: new Date().toISOString(),
  });
  writeLocalDb(db);
}

async function isExecutionMarkedCancelled(
  ctx: AuthenticatedContext,
  executionId: string,
): Promise<boolean> {
  const dbClient = ctx.admin ?? ctx.supabase;
  if (ctx.mode === 'supabase' && dbClient) {
    const { data } = await dbClient
      .from('agent_executions')
      .select('status')
      .eq('id', executionId)
      .maybeSingle();
    return data?.status === 'cancelled';
  }
  const db = readLocalDb();
  return db.agent_executions.find((e) => e.id === executionId)?.status === 'cancelled';
}

export async function createAndStartAgentExecution(
  ctx: AuthenticatedContext,
  agentId: string,
  input: {
    task: string;
    workspaceId?: string | null;
    conversationId?: string | null;
    fileIds?: string[];
    providerIdOverride?: string | null;
    modelOverride?: string | null;
    locale?: Locale;
    awaitCompletion?: boolean;
  },
): Promise<AgentExecutionRecord> {
  const agent = await getAgent(ctx, agentId);
  if (agent.status !== 'active') {
    throw new AppError(
      'VALIDATION_ERROR',
      `Agent "${agent.name}" is currently ${agent.status} and cannot execute tasks.`,
      400,
    );
  }

  const isFa = input.locale === 'fa';
  const initialLabel = isFa ? 'در صف اجرای وظیفه…' : 'Task queued for agent execution…';
  const now = new Date().toISOString();
  let executionId = '';

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('agent_executions')
      .insert({
        agent_id: agent.id,
        user_id: ctx.userId,
        workspace_id: input.workspaceId ?? agent.workspace_id ?? null,
        conversation_id: input.conversationId ?? null,
        task: input.task,
        status: 'queued',
        current_step: initialLabel,
        progress: 5,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('INTERNAL_ERROR', error?.message ?? 'Failed to queue agent execution.', 500);
    }
    executionId = String(data.id);
    await ctx.supabase.from('execution_events').insert({
      execution_id: executionId,
      seq: 1,
      type: 'status',
      label: initialLabel,
      detail: `Agent: ${agent.name}`,
    });
  } else {
    const db = readLocalDb();
    executionId = crypto.randomUUID();
    db.agent_executions.push({
      id: executionId,
      agent_id: agent.id,
      user_id: ctx.userId,
      workspace_id: input.workspaceId ?? agent.workspace_id ?? null,
      conversation_id: input.conversationId ?? null,
      task: input.task,
      status: 'queued',
      current_step: initialLabel,
      progress: 5,
      result: null,
      error: null,
      started_at: null,
      completed_at: null,
      created_at: now,
    });
    db.execution_events.push({
      id: crypto.randomUUID(),
      execution_id: executionId,
      seq: 1,
      type: 'status',
      label: initialLabel,
      detail: `Agent: ${agent.name}`,
      created_at: now,
    });
    writeLocalDb(db);
  }

  const runnerPromise = executeAgentPipeline(ctx, executionId, agent.id, input);

  if (input.awaitCompletion) {
    await runnerPromise;
  } else {
    // Detached execution persisted in database; survives HTTP request lifecycle
    runnerPromise.catch(() => undefined);
  }

  return getAgentExecution(ctx, executionId);
}

async function executeAgentPipeline(
  ctx: AuthenticatedContext,
  executionId: string,
  agentId: string,
  input: {
    task: string;
    workspaceId?: string | null;
    conversationId?: string | null;
    fileIds?: string[];
    providerIdOverride?: string | null;
    modelOverride?: string | null;
    locale?: Locale;
  },
): Promise<void> {
  const controller = new AbortController();
  activeExecutionControllers.set(executionId, controller);
  const startMs = Date.now();
  const isFa = input.locale === 'fa';
  let seq = 2;

  let resolvedProviderId: string | null = null;
  let resolvedModel: string | null = null;

  try {
    const agent = await getAgent(ctx, agentId);

    // Stage 2: Initializing
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'initializing',
      currentStep: isFa
        ? 'در حال مقداردهی اولیه محیط عامل و بررسی مجوزها…'
        : 'Initializing agent runtime and verifying provider credentials…',
      progress: 16,
      eventType: 'status',
      startedAt: new Date().toISOString(),
    });

    if (controller.signal.aborted || (await isExecutionMarkedCancelled(ctx, executionId))) {
      throw new DOMException('Cancelled', 'AbortError');
    }

    const providers = await listProviders(ctx);
    const preferredProviderId = input.providerIdOverride || agent.provider_id;
    const provider = preferredProviderId
      ? providers.find((p) => p.id === preferredProviderId && p.is_enabled)
      : providers.find((p) => p.is_enabled && (p.has_credentials || p.type === 'ollama'));

    if (!provider) {
      throw new AppError(
        'PROVIDER_NOT_CONFIGURED',
        isFa
          ? 'هیچ ارائه‌دهنده هوش مصنوعی فعالی برای اجرای این عامل متصل نیست. ابتدا کلید API را در بخش ارائه‌دهندگان تنظیم کنید.'
          : 'No operational AI provider is configured for this agent. Please configure and enable a provider first.',
        400,
      );
    }

    resolvedProviderId = provider.id;
    resolvedModel =
      input.modelOverride ||
      agent.model ||
      provider.default_model ||
      provider.custom_model_id;

    if (!resolvedModel) {
      throw new AppError(
        'VALIDATION_ERROR',
        'No model selected for agent execution. Assign a preferred model to the agent or provider.',
        400,
      );
    }

    // Stage 3: Planning
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'planning',
      currentStep: isFa
        ? 'در حال برنامه‌ریزی مراحل اجرای وظیفه و انتخاب ابزارها…'
        : 'Formulating structured execution plan and resolving capability tools…',
      progress: 32,
      eventType: 'plan',
      detail: `Provider: ${provider.name} · Model: ${resolvedModel}`,
    });

    const files =
      agent.permissions?.allowFiles && input.fileIds && input.fileIds.length > 0
        ? await getFilesByIds(ctx, input.fileIds)
        : [];

    // Stage 4: Using Tools (when agent has enabled tools)
    const toolOutputs: string[] = [];
    if (agent.tools.length > 0) {
      await appendExecutionState(ctx, executionId, seq++, {
        status: 'using_tool',
        currentStep: isFa
          ? `در حال اجرای ${agent.tools.length} ابزار متصل‌شده عامل…`
          : `Invoking ${agent.tools.length} configured agent tool(s)…`,
        progress: 50,
        eventType: 'tool_call',
        detail: agent.tools.join(', '),
      });

      const executedTools = executeEnabledAgentTools(agent.tools, {
        task: input.task,
        agent,
        files,
      });

      for (const tr of executedTools) {
        toolOutputs.push(`### Tool Output (${tr.toolName})\n${tr.output}`);
        await appendExecutionState(ctx, executionId, seq++, {
          status: 'using_tool',
          currentStep: `${tr.toolName}: ${tr.summary}`,
          progress: 60,
          eventType: 'tool_result',
          detail: tr.output.slice(0, 600),
        });
      }
    }

    // Optional Waiting-for-User checkpoint check
    if (agent.permissions?.requireApproval && input.task.includes('[AWAIT_APPROVAL]')) {
      await appendExecutionState(ctx, executionId, seq++, {
        status: 'waiting_for_user',
        currentStep: isFa
          ? 'در انتظار تایید کاربر برای ادامه گام حساس…'
          : 'Waiting for user confirmation on approval checkpoint…',
        progress: 65,
        eventType: 'status',
      });
      return;
    }

    if (controller.signal.aborted || (await isExecutionMarkedCancelled(ctx, executionId))) {
      throw new DOMException('Cancelled', 'AbortError');
    }

    // Stage 5: Executing via Real Provider Adapter
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'executing',
      currentStep: isFa
        ? `در حال اجرای وظیفه روی مدل ${resolvedModel}…`
        : `Executing structured task on ${resolvedModel}…`,
      progress: 76,
      eventType: 'step',
    });

    const messages: NormalizedMessageInput[] = [];
    const systemBlocks: string[] = [
      `You are "${agent.name}", an enterprise AI agent executing a structured task.`,
      agent.system_instructions || 'Deliver accurate, thorough, well-structured output.',
    ];

    if (toolOutputs.length > 0) {
      systemBlocks.push(`Verified Tool Telemetry:\n${toolOutputs.join('\n\n')}`);
    }

    messages.push({ role: 'system', content: systemBlocks.join('\n\n') });

    if (agent.memory_setting === 'conversation' && input.conversationId) {
      const history = await listMessages(ctx, input.conversationId, { limit: 12 });
      for (const m of history) {
        if (m.role === 'user' || m.role === 'assistant') {
          messages.push({ role: m.role, content: m.content });
        }
      }
    }

    const { documentContextBlock, images } = prepareFilesForAiPrompt(files);
    const fullUserTask = documentContextBlock
      ? `${documentContextBlock}\n\nTask:\n${input.task}`
      : input.task;

    messages.push({
      role: 'user',
      content: fullUserTask,
      ...(images.length > 0 ? { images } : {}),
    });

    const aiResponse = await routeNonStreamingChat({
      ctx,
      providerId: resolvedProviderId,
      model: resolvedModel,
      messages,
      temperature: agent.temperature,
      maxTokens: agent.max_tokens,
      timeoutMs: 90_000,
      signal: controller.signal,
    });

    // Stage 6: Processing & Persisting Telemetry
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'processing',
      currentStep: isFa
        ? 'در حال پردازش نهایی خروجی و ثبت آمار مصرف…'
        : 'Validating output structure and recording usage telemetry…',
      progress: 92,
      eventType: 'step',
    });

    const durationMs = Date.now() - startMs;
    await recordUsageTelemetry(ctx, {
      providerId: resolvedProviderId,
      model: resolvedModel,
      conversationId: input.conversationId ?? null,
      executionId,
      promptTokens: aiResponse.usage.promptTokens,
      completionTokens: aiResponse.usage.completionTokens,
      totalTokens: aiResponse.usage.totalTokens,
      durationMs,
      status: 'success',
    });

    // Stage 7: Completed
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'completed',
      currentStep: isFa ? 'اجرای وظیفه عامل با موفقیت تکمیل شد.' : 'Agent task completed successfully.',
      progress: 100,
      eventType: 'complete',
      result: aiResponse.text,
      completedAt: new Date().toISOString(),
      detail: `Completed in ${(durationMs / 1000).toFixed(1)}s`,
    });
  } catch (err) {
    const durationMs = Date.now() - startMs;
    const isCancelled =
      (err instanceof Error && err.name === 'AbortError') ||
      (await isExecutionMarkedCancelled(ctx, executionId));

    if (isCancelled) {
      await appendExecutionState(ctx, executionId, seq++, {
        status: 'cancelled',
        currentStep: isFa ? 'اجرای وظیفه توسط کاربر لغو شد.' : 'Execution cancelled by user.',
        progress: 100,
        eventType: 'status',
        completedAt: new Date().toISOString(),
      });
      if (resolvedProviderId && resolvedModel) {
        await recordUsageTelemetry(ctx, {
          providerId: resolvedProviderId,
          model: resolvedModel,
          executionId,
          durationMs,
          status: 'cancelled',
        });
      }
      return;
    }

    const cleanError = sanitizeErrorMessage(err);
    await appendExecutionState(ctx, executionId, seq++, {
      status: 'failed',
      currentStep: isFa ? 'اجرای وظیفه با خطا مواجه شد.' : 'Execution failed.',
      progress: 100,
      eventType: 'error',
      error: cleanError,
      detail: cleanError,
      completedAt: new Date().toISOString(),
    });

    if (resolvedProviderId && resolvedModel) {
      await recordUsageTelemetry(ctx, {
        providerId: resolvedProviderId,
        model: resolvedModel,
        executionId,
        durationMs,
        status: 'error',
      });
    }
  } finally {
    activeExecutionControllers.delete(executionId);
  }
}

export async function getAgentExecution(
  ctx: AuthenticatedContext,
  executionId: string,
): Promise<AgentExecutionRecord> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('agent_executions')
      .select('*')
      .eq('id', executionId)
      .eq('user_id', ctx.userId)
      .maybeSingle();

    if (error || !data) {
      throw new AppError('NOT_FOUND', 'Execution record not found.', 404);
    }

    const { data: evRows } = await ctx.supabase
      .from('execution_events')
      .select('*')
      .eq('execution_id', executionId)
      .order('seq', { ascending: true });

    const events: ExecutionEventRecord[] = (evRows ?? []).map((e) => ({
      id: String(e.id),
      execution_id: String(e.execution_id),
      seq: Number(e.seq),
      type: e.type as ExecutionEventRecord['type'],
      label: String(e.label),
      detail: e.detail ? String(e.detail) : null,
      created_at: String(e.created_at),
    }));

    return mapExecutionRow(data as Record<string, unknown>, events);
  }

  const db = readLocalDb();
  const exec = db.agent_executions.find((e) => e.id === executionId && e.user_id === ctx.userId);
  if (!exec) throw new AppError('NOT_FOUND', 'Execution record not found.', 404);
  const events = db.execution_events
    .filter((ev) => ev.execution_id === executionId)
    .sort((a, b) => a.seq - b.seq);
  return { ...exec, events };
}

export async function listAgentExecutions(
  ctx: AuthenticatedContext,
  agentId?: string,
): Promise<AgentExecutionRecord[]> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    let q = ctx.supabase
      .from('agent_executions')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (agentId) q = q.eq('agent_id', agentId);
    const { data, error } = await q;
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return (data ?? []).map((r) => mapExecutionRow(r as Record<string, unknown>));
  }

  const db = readLocalDb();
  return db.agent_executions
    .filter((e) => e.user_id === ctx.userId && (!agentId || e.agent_id === agentId))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 50);
}

export async function cancelAgentExecution(
  ctx: AuthenticatedContext,
  executionId: string,
): Promise<AgentExecutionRecord> {
  const existing = await getAgentExecution(ctx, executionId);
  if (['completed', 'failed', 'cancelled'].includes(existing.status)) {
    return existing;
  }

  const controller = activeExecutionControllers.get(executionId);
  if (controller) {
    controller.abort();
  }

  const now = new Date().toISOString();
  if (ctx.mode === 'supabase' && ctx.supabase) {
    await ctx.supabase
      .from('agent_executions')
      .update({
        status: 'cancelled',
        current_step: 'Execution cancelled by user.',
        completed_at: now,
      })
      .eq('id', executionId)
      .eq('user_id', ctx.userId);
  } else {
    const db = readLocalDb();
    const exec = db.agent_executions.find((e) => e.id === executionId && e.user_id === ctx.userId);
    if (exec) {
      exec.status = 'cancelled';
      exec.current_step = 'Execution cancelled by user.';
      exec.completed_at = now;
      writeLocalDb(db);
    }
  }

  return getAgentExecution(ctx, executionId);
}

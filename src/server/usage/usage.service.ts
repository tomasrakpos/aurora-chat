import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { computeTransparentCostUsd } from '@/server/providers/catalog';
import { listProviders } from '@/server/providers/provider.service';
import { listModelsForUser } from '@/server/models/model.service';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { UsageDashboardSummary, UsageRecord } from '@/types/domain';

export async function recordUsageTelemetry(
  ctx: AuthenticatedContext,
  input: {
    providerId?: string | null;
    model?: string | null;
    conversationId?: string | null;
    executionId?: string | null;
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
    durationMs?: number | null;
    status: 'success' | 'error' | 'cancelled';
  },
): Promise<UsageRecord> {
  const promptTokens = typeof input.promptTokens === 'number' ? input.promptTokens : null;
  const completionTokens =
    typeof input.completionTokens === 'number' ? input.completionTokens : null;
  const totalTokens =
    typeof input.totalTokens === 'number'
      ? input.totalTokens
      : promptTokens !== null || completionTokens !== null
        ? (promptTokens ?? 0) + (completionTokens ?? 0)
        : null;

  let customRates: { inputCostPer1M?: number; outputCostPer1M?: number; isFree?: boolean } | undefined;
  if (input.providerId && input.model) {
    try {
      const models = await listModelsForUser(ctx);
      const found = models.find(
        (m) => m.provider_id === input.providerId && m.model_id === input.model,
      );
      if (found) {
        customRates = {
          isFree: found.is_free,
          inputCostPer1M: found.capabilities.inputCostPer1M,
          outputCostPer1M: found.capabilities.outputCostPer1M,
        };
      }
    } catch {
      // Optional rate lookup
    }
  }

  const estimatedCostUsd = input.model
    ? computeTransparentCostUsd(input.model, promptTokens, completionTokens, customRates)
    : null;

  const now = new Date().toISOString();
  const dbClient = ctx.admin ?? ctx.supabase;

  if (ctx.mode === 'supabase' && dbClient) {
    const { data } = await dbClient
      .from('usage_records')
      .insert({
        user_id: ctx.userId,
        provider_id: input.providerId ?? null,
        model: input.model ?? null,
        conversation_id: input.conversationId ?? null,
        execution_id: input.executionId ?? null,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        estimated_cost_usd: estimatedCostUsd,
        duration_ms: input.durationMs ?? null,
        status: input.status,
      })
      .select('*')
      .maybeSingle();

    return {
      id: data?.id ? String(data.id) : crypto.randomUUID(),
      user_id: ctx.userId,
      provider_id: input.providerId ?? null,
      model: input.model ?? null,
      conversation_id: input.conversationId ?? null,
      execution_id: input.executionId ?? null,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCostUsd,
      duration_ms: input.durationMs ?? null,
      status: input.status,
      created_at: data?.created_at ? String(data.created_at) : now,
    };
  }

  const db = readLocalDb();
  const rec: UsageRecord = {
    id: crypto.randomUUID(),
    user_id: ctx.userId,
    provider_id: input.providerId ?? null,
    model: input.model ?? null,
    conversation_id: input.conversationId ?? null,
    execution_id: input.executionId ?? null,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: totalTokens,
    estimated_cost_usd: estimatedCostUsd,
    duration_ms: input.durationMs ?? null,
    status: input.status,
    created_at: now,
  };
  db.usage_records.push(rec);
  writeLocalDb(db);
  return rec;
}

export async function getUsageDashboardSummary(
  ctx: AuthenticatedContext,
): Promise<UsageDashboardSummary> {
  const providers = await listProviders(ctx);
  const providerNameMap = new Map(providers.map((p) => [p.id, p.name]));

  let records: UsageRecord[] = [];
  let agentExecutionsCount = 0;

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data } = await ctx.supabase
      .from('usage_records')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(500);

    records = (data ?? []).map((r) => ({
      id: String(r.id),
      user_id: String(r.user_id),
      provider_id: r.provider_id ? String(r.provider_id) : null,
      model: r.model ? String(r.model) : null,
      conversation_id: r.conversation_id ? String(r.conversation_id) : null,
      execution_id: r.execution_id ? String(r.execution_id) : null,
      prompt_tokens: typeof r.prompt_tokens === 'number' ? r.prompt_tokens : null,
      completion_tokens: typeof r.completion_tokens === 'number' ? r.completion_tokens : null,
      total_tokens: typeof r.total_tokens === 'number' ? r.total_tokens : null,
      estimated_cost_usd: r.estimated_cost_usd !== null ? Number(r.estimated_cost_usd) : null,
      duration_ms: typeof r.duration_ms === 'number' ? r.duration_ms : null,
      status: r.status as UsageRecord['status'],
      created_at: String(r.created_at),
    }));

    const { count } = await ctx.supabase
      .from('agent_executions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', ctx.userId);
    agentExecutionsCount = count ?? 0;
  } else {
    const db = readLocalDb();
    records = db.usage_records
      .filter((r) => r.user_id === ctx.userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    agentExecutionsCount = db.agent_executions.filter((e) => e.user_id === ctx.userId).length;
  }

  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let totalTokens = 0;
  let costAcc = 0;
  let hasAnyKnownCost = false;
  let durationSum = 0;
  let durationCount = 0;
  let successfulRequests = 0;
  let failedRequests = 0;
  let cancelledRequests = 0;

  const byProviderMap = new Map<
    string,
    {
      providerId: string | null;
      providerName: string;
      requests: number;
      tokens: number;
      failed: number;
      costSum: number;
      hasCost: boolean;
      latencySum: number;
      latencyCount: number;
    }
  >();

  const byModelMap = new Map<
    string,
    { model: string; requests: number; tokens: number; costSum: number; hasCost: boolean }
  >();

  for (const r of records) {
    if (r.status === 'success') successfulRequests++;
    else if (r.status === 'error') failedRequests++;
    else if (r.status === 'cancelled') cancelledRequests++;

    if (typeof r.prompt_tokens === 'number') totalPromptTokens += r.prompt_tokens;
    if (typeof r.completion_tokens === 'number') totalCompletionTokens += r.completion_tokens;
    if (typeof r.total_tokens === 'number') totalTokens += r.total_tokens;
    if (typeof r.estimated_cost_usd === 'number') {
      costAcc += r.estimated_cost_usd;
      hasAnyKnownCost = true;
    }
    if (typeof r.duration_ms === 'number') {
      durationSum += r.duration_ms;
      durationCount++;
    }

    const pKey = r.provider_id ?? 'unknown';
    const pEntry = byProviderMap.get(pKey) ?? {
      providerId: r.provider_id,
      providerName: (r.provider_id && providerNameMap.get(r.provider_id)) || 'Deleted / Custom Provider',
      requests: 0,
      tokens: 0,
      failed: 0,
      costSum: 0,
      hasCost: false,
      latencySum: 0,
      latencyCount: 0,
    };
    pEntry.requests++;
    if (typeof r.total_tokens === 'number') pEntry.tokens += r.total_tokens;
    if (r.status === 'error') pEntry.failed++;
    if (typeof r.estimated_cost_usd === 'number') {
      pEntry.costSum += r.estimated_cost_usd;
      pEntry.hasCost = true;
    }
    if (typeof r.duration_ms === 'number') {
      pEntry.latencySum += r.duration_ms;
      pEntry.latencyCount++;
    }
    byProviderMap.set(pKey, pEntry);

    const mKey = r.model || 'unknown';
    const mEntry = byModelMap.get(mKey) ?? {
      model: mKey,
      requests: 0,
      tokens: 0,
      costSum: 0,
      hasCost: false,
    };
    mEntry.requests++;
    if (typeof r.total_tokens === 'number') mEntry.tokens += r.total_tokens;
    if (typeof r.estimated_cost_usd === 'number') {
      mEntry.costSum += r.estimated_cost_usd;
      mEntry.hasCost = true;
    }
    byModelMap.set(mKey, mEntry);
  }

  return {
    totalRequests: records.length,
    successfulRequests,
    failedRequests,
    cancelledRequests,
    totalPromptTokens,
    totalCompletionTokens,
    totalTokens,
    knownCostUsd: hasAnyKnownCost ? Number(costAcc.toFixed(6)) : null,
    averageDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : null,
    agentExecutionsCount,
    byProvider: Array.from(byProviderMap.values()).map((p) => ({
      providerId: p.providerId,
      providerName: p.providerName,
      requests: p.requests,
      tokens: p.tokens,
      failed: p.failed,
      costUsd: p.hasCost ? Number(p.costSum.toFixed(6)) : null,
      avgLatencyMs: p.latencyCount > 0 ? Math.round(p.latencySum / p.latencyCount) : null,
    })),
    byModel: Array.from(byModelMap.values())
      .sort((a, b) => b.requests - a.requests)
      .map((m) => ({
        model: m.model,
        requests: m.requests,
        tokens: m.tokens,
        costUsd: m.hasCost ? Number(m.costSum.toFixed(6)) : null,
      })),
    recentRecords: records.slice(0, 40),
  };
}

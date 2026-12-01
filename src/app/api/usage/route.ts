import { NextResponse } from 'next/server';
import { handleRouteError, requireUser } from '@/lib/api';

/** Aggregated usage analytics for the signed-in user. Honest about gaps. */
export async function GET(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const url = new URL(request.url);
  const range = url.searchParams.get('range') ?? '30d';
  const since =
    range === '7d' ? new Date(Date.now() - 7 * 86_400_000)
    : range === '90d' ? new Date(Date.now() - 90 * 86_400_000)
    : new Date(Date.now() - 30 * 86_400_000);

  const { data: records, error } = await supabase
    .from('usage_records')
    .select('id, provider_id, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, duration_ms, status, created_at, providers(name, type)')
    .eq('user_id', user.id)
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) return handleRouteError(error);

  const rows = records ?? [];
  const totalRequests = rows.length;
  const totalTokens = rows.reduce((acc, r) => acc + (r.total_tokens ?? 0), 0);
  const errorCount = rows.filter((r) => r.status === 'error').length;
  const latencies = rows.map((r) => r.duration_ms).filter((v): v is number => typeof v === 'number');
  const avgLatency = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
  const costValues = rows.map((r) => r.estimated_cost_usd).filter((v): v is number => v !== null && v !== undefined);
  const totalCost = costValues.length ? costValues.reduce((a, b) => a + Number(b), 0) : null;
  const tokensReported = rows.some((r) => r.total_tokens !== null);

  // Per-provider rollup
  const byProviderMap = new Map<string, { provider_id: string | null; name: string; requests: number; tokens: number; errors: number; cost: number | null }>();
  for (const r of rows) {
    const key = r.provider_id ?? 'unknown';
    const providerName = (r as any).providers?.name ?? 'Deleted provider';
    const entry = byProviderMap.get(key) ?? { provider_id: r.provider_id, name: providerName, requests: 0, tokens: 0, errors: 0, cost: null };
    entry.requests += 1;
    entry.tokens += r.total_tokens ?? 0;
    if (r.status === 'error') entry.errors += 1;
    if (r.estimated_cost_usd !== null && r.estimated_cost_usd !== undefined) {
      entry.cost = (entry.cost ?? 0) + Number(r.estimated_cost_usd);
    }
    byProviderMap.set(key, entry);
  }

  // Per-day series for the chart
  const dayKey = (iso: string) => iso.slice(0, 10);
  const byDayMap = new Map<string, { date: string; requests: number; tokens: number }>();
  for (const r of rows) {
    const key = dayKey(r.created_at);
    const entry = byDayMap.get(key) ?? { date: key, requests: 0, tokens: 0 };
    entry.requests += 1;
    entry.tokens += r.total_tokens ?? 0;
    byDayMap.set(key, entry);
  }
  const byDay = [...byDayMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  // Recent activity (latest 15)
  const recent = rows.slice(0, 15).map((r) => ({
    id: r.id,
    model: r.model,
    provider: (r as any).providers?.name ?? null,
    total_tokens: r.total_tokens,
    duration_ms: r.duration_ms,
    status: r.status,
    created_at: r.created_at
  }));

  return NextResponse.json({
    range,
    totals: {
      requests: totalRequests,
      tokens: totalTokens,
      tokens_reported: tokensReported,
      errors: errorCount,
      error_rate: totalRequests ? Math.round((errorCount / totalRequests) * 1000) / 10 : 0,
      avg_latency_ms: avgLatency,
      estimated_cost_usd: totalCost
    },
    by_provider: [...byProviderMap.values()].sort((a, b) => b.requests - a.requests),
    by_day: byDay,
    recent
  });
}

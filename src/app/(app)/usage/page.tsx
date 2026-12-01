'use client';
import { useEffect, useMemo, useState } from 'react';
import { Zap, Timer, AlertTriangle, Coins, BarChart3, RefreshCw } from 'lucide-react';
import { useLocale } from '@/components/locale-provider';

interface UsageData {
  range: string;
  totals: {
    requests: number;
    tokens: number;
    tokens_reported: boolean;
    errors: number;
    error_rate: number;
    avg_latency_ms: number | null;
    estimated_cost_usd: number | null;
  };
  by_provider: Array<{ provider_id: string | null; name: string; requests: number; tokens: number; errors: number; cost: number | null }>;
  by_day: Array<{ date: string; requests: number; tokens: number }>;
  recent: Array<{ id: string; model: string | null; provider: string | null; total_tokens: number | null; duration_ms: number | null; status: string; created_at: string }>;
}

const RANGES = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' }
] as const;

const fmt = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export default function UsagePage() {
  const { messages: t } = useLocale();
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('30d');
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/usage?range=${range}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [range]);

  const maxDayRequests = useMemo(() => Math.max(1, ...(data?.by_day.map((d) => d.requests) ?? [1])), [data]);

  const kpis = data
    ? [
        { icon: Zap, label: t.usage.requests, value: fmt.format(data.totals.requests) },
        { icon: BarChart3, label: t.usage.tokens, value: data.totals.tokens_reported ? compact.format(data.totals.tokens) : '—', sub: data.totals.tokens_reported ? undefined : t.usage.notReported },
        { icon: Timer, label: t.usage.avgLatency, value: data.totals.avg_latency_ms !== null ? `${(data.totals.avg_latency_ms / 1000).toFixed(2)}s` : '—' },
        { icon: AlertTriangle, label: t.usage.errorRate, value: `${data.totals.error_rate}%`, danger: data.totals.error_rate > 10 },
        { icon: Coins, label: t.usage.estCost, value: data.totals.estimated_cost_usd !== null ? `$${data.totals.estimated_cost_usd.toFixed(4)}` : '—', sub: data.totals.estimated_cost_usd !== null ? 'Upper-bound list price' : t.usage.notReported }
      ]
    : [];

  return (
    <div className="h-full overflow-y-auto bg-ink-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-ink-border">
          <div>
            <span className="eyebrow"><span className="inline-block h-px w-6 bg-[rgb(var(--gold)/0.7)]" />Ledger</span>
            <h1 className="mt-2 font-display font-medium text-[28px] sm:text-3xl tracking-tight leading-[1.1]">{t.usage.title}</h1>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-xl leading-relaxed">{t.usage.subtitle}</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-ink-border bg-ink-surface p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={`px-3.5 py-1.5 text-xs rounded-lg transition-all ${range === r.id ? 'bg-ink-accent text-ink-accent-fg font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]' : 'text-ink-secondary hover:text-ink-text'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4 pt-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{[0,1,2,3,4].map((i) => <div key={i} className="skeleton h-24" />)}</div>
            <div className="skeleton h-48 w-full" />
            <div className="skeleton h-64 w-full" />
          </div>
        ) : !data || data.totals.requests === 0 ? (
          <div className="pt-16 pb-24 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-ink-border bg-ink-surface flex items-center justify-center">
              <RefreshCw className="h-6 w-6 text-ink-secondary" strokeWidth={1.5} />
            </div>
            <p className="mt-6 text-sm text-ink-secondary max-w-sm mx-auto">{t.usage.noData}</p>
          </div>
        ) : (
          <div className="pt-6 pb-16 space-y-6">
            {/* KPI cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {kpis.map(({ icon: Icon, label, value, sub, danger }) => (
                <div key={label} className="panel p-4 relative overflow-hidden">
                  <span aria-hidden className="absolute top-0 start-0 end-0 h-[2px] bg-gradient-to-r from-transparent via-[rgb(var(--gold)/0.6)] to-transparent" />
                  <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-ink-muted">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span className="truncate">{label}</span>
                  </div>
                  <div className={`mt-2 text-xl font-semibold tracking-tight font-mono tabular-nums ${danger ? 'text-red-400' : ''}`}>{value}</div>
                  {sub && <div className="mt-1 text-[10px] text-ink-muted leading-tight">{sub}</div>}
                </div>
              ))}
            </div>

            {/* Activity chart */}
            <section className="rounded-2xl border border-ink-border bg-ink-surface p-5">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-secondary">Requests per day</h2>
              <div className="mt-4 flex items-end gap-[3px] h-36" role="img" aria-label="Requests per day chart">
                {data.by_day.length === 0 && <p className="text-sm text-ink-muted self-center mx-auto">No requests in this range.</p>}
                {data.by_day.map((d) => (
                  <div key={d.date} className="flex-1 min-w-[6px] flex flex-col items-center gap-1.5 group" title={`${d.date} — ${d.requests} requests, ${compact.format(d.tokens)} tokens`}>
                    <div className="w-full flex flex-col justify-end h-28">
                      <div
                        className="w-full rounded-sm bg-gradient-to-t from-[rgb(var(--gold)/0.55)] to-[rgb(var(--gold-strong)/0.85)] group-hover:from-[rgb(var(--gold)/0.8)] group-hover:to-[rgb(var(--gold-strong))] transition-all duration-200"
                        style={{ height: `${Math.max(4, (d.requests / maxDayRequests) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[8px] text-ink-muted font-mono [writing-mode:vertical-rl] rotate-180 h-8 hidden sm:block">{d.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid lg:grid-cols-5 gap-6">
              {/* By provider */}
              <section className="lg:col-span-2 rounded-2xl border border-ink-border bg-ink-surface p-5">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-gold-strong/90">{t.usage.byProvider}</h2>
                <div className="mt-3 divide-y divide-ink-border">
                  {data.by_provider.map((p) => (
                    <div key={p.provider_id ?? p.name} className="py-2.5 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium truncate">{p.name}</p>
                        <p className="text-[10px] text-ink-muted">{p.errors > 0 ? `${p.errors} errors · ` : ''}{compact.format(p.tokens)} tokens</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-mono tabular-nums">{fmt.format(p.requests)}</p>
                        <p className="text-[9px] uppercase tracking-wide text-ink-muted">requests</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Recent activity */}
              <section className="lg:col-span-3 rounded-2xl border border-ink-border bg-ink-surface p-5 overflow-hidden">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-gold-strong/90">{t.usage.recent}</h2>
                <div className="mt-3 overflow-x-auto -mx-5 px-5">
                  <table className="w-full text-[12px] min-w-[520px]">
                    <thead>
                      <tr className="text-left text-[9px] uppercase tracking-[0.2em] text-ink-muted">
                        <th className="py-2 pe-3 font-medium">Time</th>
                        <th className="py-2 pe-3 font-medium">Model</th>
                        <th className="py-2 pe-3 font-medium text-right">Tokens</th>
                        <th className="py-2 pe-3 font-medium text-right">Latency</th>
                        <th className="py-2 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-border">
                      {data.recent.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 pe-3 text-ink-secondary whitespace-nowrap">{new Date(r.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="py-2 pe-3 font-mono text-[11px] max-w-40 truncate" title={r.model ?? ''}>{r.model ?? '—'}</td>
                          <td className="py-2 pe-3 text-right font-mono tabular-nums">{r.total_tokens ?? '—'}</td>
                          <td className="py-2 pe-3 text-right font-mono tabular-nums">{r.duration_ms !== null ? `${(r.duration_ms / 1000).toFixed(2)}s` : '—'}</td>
                          <td className="py-2 text-right">
                            <span className={`inline-block h-1.5 w-1.5 rounded-full ${r.status === 'success' ? 'bg-emerald-400' : r.status === 'error' ? 'bg-red-400' : 'bg-zinc-500'}`} title={r.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

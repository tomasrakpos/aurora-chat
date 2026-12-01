'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Clock,
  DollarSign,
  Menu,
  RefreshCw,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { apiFetch } from '@/lib/api-client';
import {
  formatCurrencyUsd,
  formatNumber,
  formatRelativeTime,
} from '@/lib/utils';
import type { UsageDashboardSummary } from '@/types/domain';

export function UsageView({ onOpenMobileSidebar }: { onOpenMobileSidebar: () => void }) {
  const { t, locale } = useI18n();
  const [summary, setSummary] = useState<UsageDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUsage = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ summary: UsageDashboardSummary }>('/api/usage');
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, []);

  const statCards = summary
    ? [
        {
          label: t.usage.totalRequests,
          value: formatNumber(summary.totalRequests, locale),
          icon: Activity,
        },
        {
          label: t.usage.totalTokens,
          value: formatNumber(summary.totalTokens, locale),
          icon: BarChart3,
        },
        {
          label: t.usage.estimatedCost,
          value: formatCurrencyUsd(summary.knownCostUsd),
          icon: DollarSign,
        },
        {
          label: t.usage.avgLatency,
          value:
            summary.averageDurationMs !== null ? `${summary.averageDurationMs} ms` : '—',
          icon: Clock,
        },
        {
          label: t.usage.failedRequests,
          value: formatNumber(summary.failedRequests, locale),
          icon: AlertTriangle,
        },
        {
          label: t.usage.agentRuns,
          value: formatNumber(summary.agentExecutionsCount, locale),
          icon: Bot,
        },
      ]
    : [];

  return (
    <div className="flex h-screen flex-1 flex-col bg-canvas overflow-y-auto min-w-0">
      <header className="flex items-center justify-between border-b border-border px-6 py-4 bg-canvas/90 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden rounded-lg border border-border bg-surface p-1.5 text-fg-secondary"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-fg">
              {t.usage.title}
            </h1>
            <p className="text-xs text-fg-secondary hidden sm:block mt-0.5">{t.usage.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchUsage}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg hover:bg-elevated"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-6">
        {loading && !summary ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl border border-border bg-surface animate-pulse"
              />
            ))}
          </div>
        ) : summary ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
              {statCards.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div
                    key={i}
                    className="rounded-2xl border border-border bg-surface p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-fg-muted">
                      <span>{card.label}</span>
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </div>
                    <div className="text-xl font-semibold tracking-tight text-fg font-mono" dir="ltr">
                      {card.value}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-fg-muted">{t.usage.costNote}</p>

            {/* Provider & Model Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-border bg-surface p-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-3">
                  {t.usage.byProvider}
                </h2>
                {summary.byProvider.length === 0 ? (
                  <p className="text-xs text-fg-muted py-4">No requests recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {summary.byProvider.map((p, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-medium text-fg">{p.providerName}</div>
                          <div className="text-[10px] text-fg-muted" dir="ltr">
                            {p.requests} req · {formatNumber(p.tokens, locale)} tok
                            {p.avgLatencyMs !== null ? ` · ${p.avgLatencyMs}ms` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-fg" dir="ltr">
                          {formatCurrencyUsd(p.costUsd)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-3">
                  {t.usage.byModel}
                </h2>
                {summary.byModel.length === 0 ? (
                  <p className="text-xs text-fg-muted py-4">No model telemetry recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {summary.byModel.map((m, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-fg" dir="ltr">
                            {m.model}
                          </div>
                          <div className="text-[10px] text-fg-muted" dir="ltr">
                            {m.requests} req · {formatNumber(m.tokens, locale)} tok
                          </div>
                        </div>
                        <span className="font-mono text-xs text-fg" dir="ltr">
                          {formatCurrencyUsd(m.costUsd)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Telemetry Table */}
            <div className="rounded-2xl border border-border bg-surface overflow-hidden">
              <div className="border-b border-border px-5 py-3.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  {t.usage.recentActivity}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border bg-elevated/50 text-fg-muted">
                      <th className="px-4 py-2.5 text-start font-medium">Model</th>
                      <th className="px-4 py-2.5 text-start font-medium">Status</th>
                      <th className="px-4 py-2.5 text-end font-medium">Tokens</th>
                      <th className="px-4 py-2.5 text-end font-medium">Latency</th>
                      <th className="px-4 py-2.5 text-end font-medium">Cost</th>
                      <th className="px-4 py-2.5 text-end font-medium">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentRecords.map((rec) => (
                      <tr key={rec.id} className="border-b border-border/60 last:border-b-0">
                        <td className="px-4 py-2.5 font-mono text-fg" dir="ltr">
                          {rec.model || '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase">
                            {rec.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-end font-mono text-fg-secondary" dir="ltr">
                          {rec.total_tokens !== null ? formatNumber(rec.total_tokens, locale) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-end font-mono text-fg-secondary" dir="ltr">
                          {rec.duration_ms !== null ? `${rec.duration_ms}ms` : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-end font-mono text-fg-secondary" dir="ltr">
                          {formatCurrencyUsd(rec.estimated_cost_usd)}
                        </td>
                        <td className="px-4 py-2.5 text-end text-fg-muted">
                          {formatRelativeTime(rec.created_at, locale)}
                        </td>
                      </tr>
                    ))}
                    {summary.recentRecords.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-fg-muted">
                          No telemetry events recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

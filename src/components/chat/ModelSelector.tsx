'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Circle, KeyRound, Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import { PROVIDER_CATALOG } from '@/server/providers/catalog';
import { cn } from '@/lib/utils';
import type { ModelRecord, ProviderRecord } from '@/types/domain';

export function isProviderOperationalForRouting(p: ProviderRecord): boolean {
  if (!p.is_enabled) return false;
  if (p.status === 'error') return false;
  const blueprint = PROVIDER_CATALOG[p.type];
  if (blueprint.requiresApiKey) {
    return p.has_credentials && p.credential_valid !== false;
  }
  return Boolean(p.base_url);
}

export function ModelSelector({
  providers,
  models,
  selectedProviderId,
  selectedModelId,
  onSelect,
  onOpenProviders,
}: {
  providers: ProviderRecord[];
  models: ModelRecord[];
  selectedProviderId: string | null;
  selectedModelId: string | null;
  onSelect: (providerId: string, modelId: string) => void;
  onOpenProviders: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');

  const operationalProviders = useMemo(
    () => providers.filter(isProviderOperationalForRouting),
    [providers],
  );

  const grouped = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return operationalProviders
      .map((provider) => {
        const providerModels = models.filter(
          (m) =>
            m.provider_id === provider.id &&
            m.is_enabled &&
            (!q ||
              m.model_id.toLowerCase().includes(q) ||
              (m.name && m.name.toLowerCase().includes(q)) ||
              provider.name.toLowerCase().includes(q)),
        );
        return { provider, models: providerModels };
      })
      .filter((g) => g.models.length > 0);
  }, [operationalProviders, models, filter]);

  const activeProvider = operationalProviders.find((p) => p.id === selectedProviderId);
  const activeModel = models.find(
    (m) =>
      m.provider_id === selectedProviderId &&
      m.model_id === selectedModelId &&
      m.is_enabled,
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors max-w-[260px]',
          activeProvider && activeModel
            ? 'border-border bg-elevated text-fg hover:border-border-strong'
            : 'border-border-strong bg-surface text-fg-secondary hover:text-fg',
        )}
      >
        <Circle
          className={cn(
            'h-2 w-2 shrink-0 fill-current',
            activeProvider && activeModel ? 'text-fg' : 'text-fg-muted',
          )}
        />
        <span className="truncate font-medium">
          {activeProvider && activeModel
            ? `${activeModel.name || activeModel.model_id}`
            : t.models.noOperationalModels}
        </span>
        {activeProvider && (
          <span className="hidden sm:inline text-[10px] text-fg-muted truncate">
            · {activeProvider.name}
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-muted" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute bottom-10 start-0 z-40 w-80 max-w-[90vw] rounded-xl border border-border-strong bg-surface shadow-modal overflow-hidden">
            <div className="border-b border-border p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-fg-muted" />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder={t.models.selectorLabel}
                  autoFocus
                  className="w-full rounded-lg border border-border bg-elevated ps-8 pe-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5 space-y-2">
              {grouped.length === 0 ? (
                <div className="p-4 text-center space-y-2.5">
                  <p className="text-xs text-fg-secondary">{t.models.noOperationalModels}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenProviders();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{t.models.connectProviderLink}</span>
                  </button>
                </div>
              ) : (
                grouped.map(({ provider, models: pModels }) => (
                  <div key={provider.id}>
                    <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                      <span>{provider.name}</span>
                      <span className="font-normal normal-case">{t.models.operational}</span>
                    </div>
                    <div className="space-y-0.5">
                      {pModels.map((m) => {
                        const isSelected =
                          selectedProviderId === provider.id && selectedModelId === m.model_id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              onSelect(provider.id, m.model_id);
                              setOpen(false);
                            }}
                            className={cn(
                              'flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors',
                              isSelected
                                ? 'bg-elevated text-fg font-medium'
                                : 'text-fg-secondary hover:bg-subtle/60 hover:text-fg',
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate">{m.name || m.model_id}</span>
                                {m.is_free && (
                                  <span className="rounded border border-border px-1 py-0.2 text-[9px] uppercase text-fg-muted">
                                    {t.models.freeBadge}
                                  </span>
                                )}
                                {m.is_custom && (
                                  <span className="rounded border border-border px-1 py-0.2 text-[9px] uppercase text-fg-muted">
                                    {t.models.customBadge}
                                  </span>
                                )}
                              </div>
                              {m.description ? (
                                <p className="mt-0.5 truncate text-[10px] text-fg-muted">
                                  {m.description}
                                </p>
                              ) : m.context_window ? (
                                <p className="mt-0.5 text-[10px] font-mono text-fg-muted" dir="ltr">
                                  {Math.round(m.context_window / 1000)}k {t.models.contextTokens}
                                </p>
                              ) : null}
                            </div>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-fg" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-border p-2 bg-elevated/50 flex items-center justify-between">
              <span className="text-[10px] text-fg-muted">
                {operationalProviders.length} active provider(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenProviders();
                }}
                className="text-[11px] font-medium text-fg hover:underline"
              >
                {t.models.connectProviderLink}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Loader2,
  Menu,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { ProviderModal } from '@/components/providers/ProviderModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n';
import { apiFetch } from '@/lib/api-client';
import { formatRelativeTime } from '@/lib/utils';
import { PROVIDER_CATALOG } from '@/server/providers/catalog';
import type { ModelRecord, ProviderRecord, ProviderType } from '@/types/domain';

export function ProvidersView({
  providers,
  models,
  onRefresh,
  onOpenMobileSidebar,
}: {
  providers: ProviderRecord[];
  models: ModelRecord[];
  onRefresh: () => Promise<void>;
  onOpenMobileSidebar: () => void;
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<ProviderRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProviderRecord | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [discoveringId, setDiscoveringId] = useState<string | null>(null);
  const [expandedProviderId, setExpandedProviderId] = useState<string | null>(null);
  const [customModelDraft, setCustomModelDraft] = useState<Record<string, string>>({});

  const handleSaveProvider = async (payload: {
    name: string;
    type: ProviderType;
    apiKey?: string;
    baseUrl: string;
    apiEndpoint: string | null;
    defaultModel: string | null;
    customModelId: string | null;
    organizationId: string | null;
    projectId: string | null;
    customHeaders: Record<string, string>;
    description: string | null;
    isEnabled: boolean;
  }) => {
    if (editingProvider) {
      await apiFetch(`/api/providers/${editingProvider.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      notify('Provider updated.', 'success');
    } else {
      const created = await apiFetch<{ provider: ProviderRecord }>('/api/providers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setExpandedProviderId(created.provider.id);
      notify('Provider added and encrypted.', 'success');
    }
    await onRefresh();
  };

  const handleTest = async (provider: ProviderRecord) => {
    setTestingId(provider.id);
    try {
      const res = await apiFetch<{ ok: boolean; latencyMs: number; message: string }>(
        `/api/providers/${provider.id}/test`,
        { method: 'POST' },
      );
      if (res.ok) {
        notify(`${res.message} (${res.latencyMs}ms)`, 'success');
      } else {
        notify(res.message, 'error');
      }
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Connection test failed.', 'error');
    } finally {
      setTestingId(null);
    }
  };

  const handleDiscoverModels = async (provider: ProviderRecord) => {
    setDiscoveringId(provider.id);
    try {
      const res = await apiFetch<{ discoveredCount: number }>(
        `/api/providers/${provider.id}/models?discover=true`,
      );
      setExpandedProviderId(provider.id);
      notify(`Discovered ${res.discoveredCount} model(s) from ${provider.name}.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Model discovery failed.', 'error');
    } finally {
      setDiscoveringId(null);
    }
  };

  const handleToggleEnabled = async (provider: ProviderRecord) => {
    try {
      await apiFetch(`/api/providers/${provider.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !provider.is_enabled }),
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to toggle provider.', 'error');
    }
  };

  const handleSetDefaultModel = async (provider: ProviderRecord, modelId: string) => {
    try {
      await apiFetch(`/api/providers/${provider.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ defaultModel: modelId }),
      });
      notify(`Default model set to ${modelId}.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update default model.', 'error');
    }
  };

  const handleAddCustomModel = async (providerId: string) => {
    const raw = (customModelDraft[providerId] ?? '').trim();
    if (!raw) return;
    try {
      await apiFetch(`/api/providers/${providerId}/models`, {
        method: 'POST',
        body: JSON.stringify({ modelId: raw, isEnabled: true }),
      });
      setCustomModelDraft((prev) => ({ ...prev, [providerId]: '' }));
      notify(`Added custom model "${raw}".`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add model.', 'error');
    }
  };

  const handleToggleModel = async (m: ModelRecord) => {
    try {
      await apiFetch(`/api/models/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !m.is_enabled }),
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update model.', 'error');
    }
  };

  return (
    <div className="flex h-screen flex-1 flex-col bg-canvas overflow-y-auto min-w-0">
      <header className="flex items-center justify-between border-b border-border px-6 py-4 bg-canvas/90 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden rounded-lg border border-border bg-surface p-1.5 text-fg-secondary"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-fg">
              {t.providers.title}
            </h1>
            <p className="text-xs text-fg-secondary hidden sm:block mt-0.5">
              {t.providers.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProvider(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg hover:opacity-90 transition-opacity shrink-0"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{t.providers.addProvider}</span>
        </button>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-4">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-fg-secondary">
          <ShieldCheck className="h-4 w-4 shrink-0 text-fg" strokeWidth={1.75} />
          <span>{t.auth.securityNote}</span>
        </div>

        {providers.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-elevated text-fg">
              <KeyRound className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <h2 className="text-sm font-semibold text-fg">{t.providers.emptyStateTitle}</h2>
            <p className="mx-auto max-w-md text-xs text-fg-secondary leading-relaxed">
              {t.providers.emptyStateBody}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingProvider(null);
                setModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.providers.addProvider}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {providers.map((provider) => {
              const bp = PROVIDER_CATALOG[provider.type];
              const providerModels = models.filter((m) => m.provider_id === provider.id);
              const isExpanded = expandedProviderId === provider.id;

              return (
                <div
                  key={provider.id}
                  className="rounded-2xl border border-border bg-surface shadow-xs overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-fg">{provider.name}</h3>
                        <span className="rounded-md border border-border bg-elevated px-2 py-0.5 text-[10px] font-medium text-fg-secondary">
                          {bp.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-[10px] font-medium text-fg">
                          {provider.status === 'operational' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : provider.status === 'error' ? (
                            <AlertCircle className="h-3 w-3" />
                          ) : (
                            <Activity className="h-3 w-3 text-fg-muted" />
                          )}
                          <span>
                            {provider.status === 'operational'
                              ? t.providers.statusOperational
                              : provider.status === 'error'
                                ? t.providers.statusError
                                : t.providers.statusUnknown}
                          </span>
                        </span>
                        {!provider.is_enabled && (
                          <span className="rounded-md border border-border px-2 py-0.5 text-[10px] text-fg-muted">
                            {t.providers.disabled}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-fg-muted">
                        <span className="font-mono truncate max-w-xs" dir="ltr">
                          {provider.base_url || bp.defaultBaseUrl}
                        </span>
                        {provider.key_hint && (
                          <span className="font-mono" dir="ltr">
                            Key: {provider.key_hint}
                            {provider.credential_valid === false ? ' (re-key needed)' : ''}
                          </span>
                        )}
                        <span>
                          {provider.last_tested_at
                            ? `${t.providers.lastTested}: ${formatRelativeTime(provider.last_tested_at, locale)}`
                            : t.providers.neverTested}
                        </span>
                      </div>

                      {provider.description && (
                        <p className="text-xs text-fg-secondary">{provider.description}</p>
                      )}

                      {provider.last_error && (
                        <div className="mt-2 rounded-lg border border-border-strong bg-elevated px-3 py-2 text-xs text-fg flex items-start gap-2">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{provider.last_error}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTest(provider)}
                        disabled={testingId === provider.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-fg hover:border-border-strong transition-colors"
                      >
                        {testingId === provider.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Activity className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {testingId === provider.id
                            ? t.providers.testing
                            : t.providers.testConnection}
                        </span>
                      </button>

                      {bp.supportsModelDiscovery && (
                        <button
                          type="button"
                          onClick={() => handleDiscoverModels(provider)}
                          disabled={discoveringId === provider.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-fg hover:border-border-strong transition-colors"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${discoveringId === provider.id ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {discoveringId === provider.id
                              ? t.providers.discovering
                              : t.providers.discoverModels}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleEnabled(provider)}
                        title={provider.is_enabled ? t.providers.disabled : t.providers.enabled}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingProvider(provider);
                          setModalOpen(true);
                        }}
                        title={t.common.edit}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(provider)}
                        title={t.common.delete}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProviderId(isExpanded ? null : provider.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs text-fg-secondary hover:text-fg"
                      >
                        <span>{providerModels.length} models</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expandable Models Drawer */}
                  {isExpanded && (
                    <div className="border-t border-border bg-elevated/40 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-fg">
                          {t.providers.modelsSection} ({providerModels.length})
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={customModelDraft[provider.id] ?? ''}
                            onChange={(e) =>
                              setCustomModelDraft((prev) => ({
                                ...prev,
                                [provider.id]: e.target.value,
                              }))
                            }
                            dir="ltr"
                            placeholder="Custom model ID (e.g. gpt-4.1)"
                            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-mono text-fg focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddCustomModel(provider.id)}
                            className="rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-fg"
                          >
                            {t.providers.addCustomModel}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                        {providerModels.map((m) => {
                          const isDefault = provider.default_model === m.model_id;
                          return (
                            <div
                              key={m.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                            >
                              <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={m.is_enabled}
                                  onChange={() => handleToggleModel(m)}
                                  className="rounded"
                                />
                                <span className="truncate font-mono text-[11px] text-fg" dir="ltr">
                                  {m.model_id}
                                </span>
                                {m.is_free && (
                                  <span className="rounded border border-border px-1 text-[9px] uppercase text-fg-muted shrink-0">
                                    Free
                                  </span>
                                )}
                              </label>
                              <button
                                type="button"
                                onClick={() => handleSetDefaultModel(provider, m.model_id)}
                                title="Set as default model"
                                className={`p-1 rounded ${
                                  isDefault ? 'text-fg' : 'text-fg-muted hover:text-fg'
                                }`}
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${isDefault ? 'fill-current' : ''}`}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ProviderModal
        open={modalOpen}
        provider={editingProvider}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveProvider}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.common.delete}
        message={`Delete provider "${deleteTarget?.name}" and its encrypted API credentials?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await apiFetch(`/api/providers/${deleteTarget.id}`, { method: 'DELETE' });
            notify('Provider deleted.', 'info');
            setDeleteTarget(null);
            await onRefresh();
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Failed to delete provider.', 'error');
          }
        }}
      />
    </div>
  );
}

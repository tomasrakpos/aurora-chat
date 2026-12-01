'use client';

import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { PROVIDER_CATALOG } from '@/server/providers/catalog';
import type { ProviderRecord, ProviderType } from '@/types/domain';

const PROVIDER_TYPES: ProviderType[] = [
  'openai',
  'anthropic',
  'gemini',
  'openrouter',
  'deepseek',
  'groq',
  'together',
  'mistral',
  'ollama',
  'openai_compatible',
  'custom',
];

export function ProviderModal({
  open,
  provider,
  onClose,
  onSave,
}: {
  open: boolean;
  provider: ProviderRecord | null;
  onClose: () => void;
  onSave: (payload: {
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
  }) => Promise<void>;
}) {
  const { t } = useI18n();
  const [type, setType] = useState<ProviderType>('openai');
  const [name, setName] = useState('OpenAI');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(PROVIDER_CATALOG.openai.defaultBaseUrl);
  const [apiEndpoint, setApiEndpoint] = useState('');
  const [defaultModel, setDefaultModel] = useState(PROVIDER_CATALOG.openai.placeholderModel);
  const [customModelId, setCustomModelId] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [headersJson, setHeadersJson] = useState('{}');
  const [description, setDescription] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setError(null);
    setApiKey('');
    if (provider) {
      setType(provider.type);
      setName(provider.name);
      setBaseUrl(provider.base_url || PROVIDER_CATALOG[provider.type].defaultBaseUrl);
      setApiEndpoint(provider.api_endpoint || '');
      setDefaultModel(provider.default_model || '');
      setCustomModelId(provider.custom_model_id || '');
      setOrganizationId(provider.organization_id || '');
      setProjectId(provider.project_id || '');
      setHeadersJson(JSON.stringify(provider.custom_headers ?? {}, null, 2));
      setDescription(provider.description || '');
      setIsEnabled(provider.is_enabled);
    } else {
      setType('openai');
      setName('OpenAI');
      setBaseUrl(PROVIDER_CATALOG.openai.defaultBaseUrl);
      setApiEndpoint('');
      setDefaultModel(PROVIDER_CATALOG.openai.placeholderModel);
      setCustomModelId('');
      setOrganizationId('');
      setProjectId('');
      setHeadersJson('{}');
      setDescription('');
      setIsEnabled(true);
    }
  }, [provider, open]);

  if (!open) return null;

  const blueprint = PROVIDER_CATALOG[type];

  const handleTypeChange = (next: ProviderType) => {
    setType(next);
    const nextBp = PROVIDER_CATALOG[next];
    if (!provider) {
      setName(nextBp.label);
      setBaseUrl(nextBp.defaultBaseUrl);
      setDefaultModel(nextBp.placeholderModel);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let parsedHeaders: Record<string, string> = {};
    if (headersJson.trim()) {
      try {
        const obj = JSON.parse(headersJson) as unknown;
        if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
          throw new Error('Custom headers must be a JSON object of string values.');
        }
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          parsedHeaders[k] = String(v);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid JSON in custom headers.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        type,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        baseUrl: baseUrl.trim(),
        apiEndpoint: apiEndpoint.trim() || null,
        defaultModel: defaultModel.trim() || null,
        customModelId: customModelId.trim() || null,
        organizationId: organizationId.trim() || null,
        projectId: projectId.trim() || null,
        customHeaders: parsedHeaders,
        description: description.trim() || null,
        isEnabled,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save provider.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-8 w-full max-w-2xl rounded-xl border border-border-strong bg-surface p-6 shadow-modal">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <div>
            <h3 className="text-base font-semibold text-fg">
              {provider ? t.providers.editProvider : t.providers.addProvider}
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-muted">
              <Lock className="h-3 w-3" />
              <span>{t.providers.securityBadge}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-fg-muted hover:bg-elevated hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto pe-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.type}
              </label>
              <select
                value={type}
                onChange={(e) => handleTypeChange(e.target.value as ProviderType)}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none"
              >
                {PROVIDER_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {PROVIDER_CATALOG[pt].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.name}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-fg-secondary">{t.providers.apiKey}</label>
              {provider?.has_credentials && (
                <span className="font-mono text-[10px] text-fg-muted" dir="ltr">
                  Stored: {provider.key_hint}
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              required={!provider && blueprint.requiresApiKey}
              placeholder={
                provider?.has_credentials
                  ? t.providers.apiKeyKeepPlaceholder
                  : t.providers.apiKeyPlaceholder
              }
              autoComplete="new-password"
              dir="ltr"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg placeholder:font-sans placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.baseUrl}
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                required
                dir="ltr"
                placeholder={blueprint.defaultBaseUrl}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg focus:border-border-strong focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.apiEndpoint}
              </label>
              <input
                type="text"
                value={apiEndpoint}
                onChange={(e) => setApiEndpoint(e.target.value)}
                dir="ltr"
                placeholder={blueprint.defaultChatEndpoint}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.defaultModel}
              </label>
              <input
                type="text"
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                dir="ltr"
                placeholder={blueprint.placeholderModel}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg focus:border-border-strong focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.providers.customModelId}
              </label>
              <input
                type="text"
                value={customModelId}
                onChange={(e) => setCustomModelId(e.target.value)}
                dir="ltr"
                placeholder="e.g. my-finetuned-model-v1"
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
              />
            </div>
          </div>

          {blueprint.supportsOrgProject && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  {t.providers.organizationId}
                </label>
                <input
                  type="text"
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value)}
                  dir="ltr"
                  placeholder="org-..."
                  className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg placeholder:text-fg-muted focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  {t.providers.projectId}
                </label>
                <input
                  type="text"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  dir="ltr"
                  placeholder="proj_..."
                  className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg placeholder:text-fg-muted focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1">
              {t.providers.customHeaders}
            </label>
            <textarea
              rows={2}
              value={headersJson}
              onChange={(e) => setHeadersJson(e.target.value)}
              dir="ltr"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg focus:border-border-strong focus:outline-none resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1">
              {t.providers.description}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Production routing endpoint"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg placeholder:text-fg-muted focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-fg cursor-pointer">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="rounded border-border"
            />
            <span>{isEnabled ? t.providers.enabled : t.providers.disabled}</span>
          </label>

          {error && (
            <div className="rounded-lg border border-border-strong bg-elevated px-3 py-2 text-xs text-fg">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-xs text-fg-secondary hover:text-fg"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50"
            >
              {saving ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

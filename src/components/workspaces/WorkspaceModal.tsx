'use client';

import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { ModelRecord, ProviderRecord, Workspace } from '@/types/domain';

export function WorkspaceModal({
  open,
  workspace,
  providers,
  models,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  workspace: Workspace | null;
  providers: ProviderRecord[];
  models: ModelRecord[];
  canDelete: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    description: string | null;
    defaultProviderId: string | null;
    defaultModel: string | null;
  }) => Promise<void>;
  onDelete?: (ws: Workspace) => Promise<void>;
}) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultProviderId, setDefaultProviderId] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (workspace) {
      setName(workspace.name);
      setDescription(workspace.description ?? '');
      setDefaultProviderId(workspace.default_provider_id ?? '');
      setDefaultModel(workspace.default_model ?? '');
    } else {
      setName('');
      setDescription('');
      setDefaultProviderId('');
      setDefaultModel('');
    }
  }, [workspace, open]);

  if (!open) return null;

  const operationalProviders = providers.filter(
    (p) => p.is_enabled && (p.has_credentials || p.type === 'ollama'),
  );
  const filteredModels = models.filter(
    (m) => m.is_enabled && (!defaultProviderId || m.provider_id === defaultProviderId),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        defaultProviderId: defaultProviderId || null,
        defaultModel: defaultModel || null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-5 shadow-modal">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-sm font-semibold text-fg">
            {workspace ? t.workspaces.editTitle : t.workspaces.createTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t.workspaces.nameLabel}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.workspaces.namePlaceholder}
              required
              maxLength={120}
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t.workspaces.descriptionLabel}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.workspaces.descriptionPlaceholder}
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                {t.workspaces.defaultProviderLabel}
              </label>
              <select
                value={defaultProviderId}
                onChange={(e) => {
                  setDefaultProviderId(e.target.value);
                  setDefaultModel('');
                }}
                className="w-full rounded-lg border border-border bg-elevated px-2.5 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">{t.common.none}</option>
                {operationalProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                {t.workspaces.defaultModelLabel}
              </label>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                disabled={!defaultProviderId}
                className="w-full rounded-lg border border-border bg-elevated px-2.5 py-2 text-xs text-fg disabled:opacity-50 focus:outline-none"
              >
                <option value="">{t.common.none}</option>
                {filteredModels.map((m) => (
                  <option key={m.id} value={m.model_id}>
                    {m.name || m.model_id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border">
            {workspace && canDelete && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(workspace)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-fg-secondary hover:text-fg hover:bg-elevated"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.workspaces.deleteBtn}</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-border px-3.5 py-1.5 text-xs text-fg-secondary hover:text-fg"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-accent-fg disabled:opacity-50"
              >
                {workspace ? t.workspaces.saveBtn : t.workspaces.createBtn}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

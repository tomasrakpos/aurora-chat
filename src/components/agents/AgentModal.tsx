'use client';

import React, { useEffect, useState } from 'react';
import {
  Bot,
  Cpu,
  Database,
  FileSearch,
  Globe,
  Layers,
  Plus,
  Shield,
  Sparkles,
  Terminal,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { BUILT_IN_TOOLS } from '@/server/agents/tools-registry';
import type {
  AgentIconKey,
  AgentRecord,
  ModelRecord,
  ProviderRecord,
  Workspace,
} from '@/types/domain';

export const AGENT_ICONS: Record<
  AgentIconKey,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  bot: Bot,
  cpu: Cpu,
  terminal: Terminal,
  'file-search': FileSearch,
  shield: Shield,
  sparkles: Sparkles,
  workflow: Workflow,
  database: Database,
  globe: Globe,
  layers: Layers,
};

export function AgentModal({
  open,
  agent,
  workspaces,
  activeWorkspaceId,
  providers,
  models,
  onClose,
  onSave,
}: {
  open: boolean;
  agent: AgentRecord | null;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  providers: ProviderRecord[];
  models: ModelRecord[];
  onClose: () => void;
  onSave: (payload: {
    workspaceId: string | null;
    name: string;
    description: string | null;
    avatar: { icon: AgentIconKey; tint: string };
    systemInstructions: string;
    providerId: string | null;
    model: string | null;
    temperature: number;
    maxTokens: number;
    tools: string[];
    knowledge: AgentRecord['knowledge'];
    memorySetting: 'none' | 'conversation';
    permissions: AgentRecord['permissions'];
    status: AgentRecord['status'];
  }) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<AgentIconKey>('bot');
  const [workspaceId, setWorkspaceId] = useState<string>('');
  const [systemInstructions, setSystemInstructions] = useState('');
  const [providerId, setProviderId] = useState<string>('');
  const [model, setModel] = useState<string>('');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [tools, setTools] = useState<string[]>(['workspace_knowledge', 'document_inspector']);
  const [knowledge, setKnowledge] = useState<AgentRecord['knowledge']>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [memorySetting, setMemorySetting] = useState<'none' | 'conversation'>('conversation');
  const [allowFiles, setAllowFiles] = useState(true);
  const [allowWeb, setAllowWeb] = useState(false);
  const [status, setStatus] = useState<AgentRecord['status']>('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (agent) {
      setName(agent.name);
      setDescription(agent.description ?? '');
      setIcon(agent.avatar?.icon ?? 'bot');
      setWorkspaceId(agent.workspace_id ?? '');
      setSystemInstructions(agent.system_instructions ?? '');
      setProviderId(agent.provider_id ?? '');
      setModel(agent.model ?? '');
      setTemperature(agent.temperature ?? 0.7);
      setMaxTokens(agent.max_tokens ?? 2048);
      setTools(agent.tools ?? []);
      setKnowledge(agent.knowledge ?? []);
      setMemorySetting(agent.memory_setting ?? 'conversation');
      setAllowFiles(Boolean(agent.permissions?.allowFiles ?? true));
      setAllowWeb(Boolean(agent.permissions?.allowWeb ?? false));
      setStatus(agent.status ?? 'active');
    } else {
      setName('');
      setDescription('');
      setIcon('bot');
      setWorkspaceId(activeWorkspaceId ?? '');
      setSystemInstructions(
        'You are a rigorous Principal Enterprise AI Agent. Analyze inputs systematically, verify facts, structure findings clearly with headings and tables, and state assumptions explicitly.',
      );
      setProviderId('');
      setModel('');
      setTemperature(0.7);
      setMaxTokens(2048);
      setTools(['workspace_knowledge', 'document_inspector', 'math_evaluator']);
      setKnowledge([]);
      setMemorySetting('conversation');
      setAllowFiles(true);
      setAllowWeb(false);
      setStatus('active');
    }
  }, [agent, open, activeWorkspaceId]);

  if (!open) return null;

  const providerModels = models.filter(
    (m) => m.is_enabled && (!providerId || m.provider_id === providerId),
  );

  const toggleTool = (key: string) => {
    setTools((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const addKnowledgeSnippet = () => {
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setKnowledge((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        name: noteTitle.trim(),
        type: 'note',
        content: noteContent.trim(),
      },
    ]);
    setNoteTitle('');
    setNoteContent('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        workspaceId: workspaceId || null,
        name: name.trim(),
        description: description.trim() || null,
        avatar: { icon, tint: 'graphite' },
        systemInstructions,
        providerId: providerId || null,
        model: model || null,
        temperature,
        maxTokens,
        tools,
        knowledge,
        memorySetting,
        permissions: { allowFiles, allowWeb },
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save agent.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-8 w-full max-w-2xl rounded-xl border border-border-strong bg-surface p-6 shadow-modal">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <h3 className="text-base font-semibold text-fg">
            {agent ? t.agents.editAgent : t.agents.createAgent}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-fg-muted hover:bg-elevated hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto pe-1">
          {/* Icon Picker */}
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">Avatar Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(AGENT_ICONS) as AgentIconKey[]).map((key) => {
                const IconComp = AGENT_ICONS[key];
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                      active
                        ? 'border-fg bg-accent text-accent-fg'
                        : 'border-border bg-elevated text-fg-secondary hover:text-fg'
                    }`}
                  >
                    <IconComp className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.name}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
                placeholder="Principal Architecture Reviewer"
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                Workspace Scope
              </label>
              <select
                value={workspaceId}
                onChange={(e) => setWorkspaceId(e.target.value)}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">All Workspaces (Global)</option>
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1">
              {t.agents.description}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Audits technical specifications, contracts, and system designs."
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:border-border-strong focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1">
              {t.agents.systemInstructions}
            </label>
            <textarea
              rows={4}
              value={systemInstructions}
              onChange={(e) => setSystemInstructions(e.target.value)}
              dir="auto"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg leading-relaxed focus:border-border-strong focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.preferredProvider}
              </label>
              <select
                value={providerId}
                onChange={(e) => {
                  setProviderId(e.target.value);
                  setModel('');
                }}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">Auto (Active Operational Provider)</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.preferredModel}
              </label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">Provider Default Model</option>
                {providerModels.map((m) => (
                  <option key={m.id} value={m.model_id}>
                    {m.name || m.model_id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.temperature} ({temperature.toFixed(2)})
              </label>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={temperature}
                onChange={(e) => setTemperature(Number.parseFloat(e.target.value))}
                className="w-full mt-2 accent-current"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.maxTokens}
              </label>
              <input
                type="number"
                min={64}
                max={200000}
                step={256}
                value={maxTokens}
                onChange={(e) => setMaxTokens(Number.parseInt(e.target.value || '2048', 10))}
                dir="ltr"
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-mono text-fg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.agents.memory}
              </label>
              <select
                value={memorySetting}
                onChange={(e) => setMemorySetting(e.target.value as 'none' | 'conversation')}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="conversation">{t.agents.memoryConversation}</option>
                <option value="none">{t.agents.memoryNone}</option>
              </select>
            </div>
          </div>

          {/* Tools Selection */}
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t.agents.tools}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BUILT_IN_TOOLS.map((tool) => {
                const checked = tools.includes(tool.key);
                return (
                  <label
                    key={tool.key}
                    className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer text-xs transition-colors ${
                      checked
                        ? 'border-border-strong bg-elevated text-fg'
                        : 'border-border bg-surface text-fg-secondary'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTool(tool.key)}
                      className="mt-0.5 rounded"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-fg">
                        {locale === 'fa' ? tool.nameFa : tool.name}
                      </div>
                      <div className="text-[10px] text-fg-muted leading-snug mt-0.5">
                        {locale === 'fa' ? tool.descriptionFa : tool.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Knowledge Sources */}
          <div className="space-y-2 rounded-xl border border-border bg-elevated/40 p-3">
            <div className="text-xs font-medium text-fg">{t.agents.knowledge}</div>
            {knowledge.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-1.5 text-xs"
              >
                <div className="truncate">
                  <span className="font-medium text-fg">{k.name}</span>
                  {k.content && (
                    <span className="ms-2 text-fg-muted">({k.content.length} chars)</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setKnowledge((prev) => prev.filter((item) => item.id !== k.id))}
                  className="text-fg-muted hover:text-fg"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Snippet title"
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg focus:outline-none"
              />
              <input
                type="text"
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Domain policy, glossary, or reference text…"
                className="sm:col-span-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={addKnowledgeSnippet}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-fg hover:bg-elevated"
            >
              <Plus className="h-3 w-3" />
              <span>{t.agents.addKnowledgeNote}</span>
            </button>
          </div>

          {/* Permissions & Status */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-fg-secondary">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowFiles}
                  onChange={(e) => setAllowFiles(e.target.checked)}
                />
                <span>{t.agents.allowFiles}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowWeb}
                  onChange={(e) => setAllowWeb(e.target.checked)}
                />
                <span>{t.agents.allowWeb}</span>
              </label>
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AgentRecord['status'])}
              className="rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs text-fg focus:outline-none"
            >
              <option value="active">{t.agents.statusActive}</option>
              <option value="paused">{t.agents.statusPaused}</option>
              <option value="archived">{t.agents.statusArchived}</option>
            </select>
          </div>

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
              disabled={saving || !name.trim()}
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

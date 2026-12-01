'use client';

import React, { useState } from 'react';
import {
  Bot,
  Copy,
  Menu,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AGENT_ICONS, AgentModal } from '@/components/agents/AgentModal';
import { ExecutionDrawer } from '@/components/agents/ExecutionDrawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n';
import { apiFetch } from '@/lib/api-client';
import type {
  AgentIconKey,
  AgentRecord,
  ModelRecord,
  ProviderRecord,
  Workspace,
} from '@/types/domain';

export function AgentsView({
  agents,
  workspaces,
  activeWorkspaceId,
  providers,
  models,
  onRefresh,
  onStartAgentChat,
  onOpenMobileSidebar,
}: {
  agents: AgentRecord[];
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  providers: ProviderRecord[];
  models: ModelRecord[];
  onRefresh: () => Promise<void>;
  onStartAgentChat: (agent: AgentRecord) => void;
  onOpenMobileSidebar: () => void;
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentRecord | null>(null);
  const [executingAgent, setExecutingAgent] = useState<AgentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentRecord | null>(null);

  const handleSave = async (payload: {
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
  }) => {
    if (editingAgent) {
      await apiFetch(`/api/agents/${editingAgent.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      notify('Agent updated.', 'success');
    } else {
      await apiFetch('/api/agents', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notify('Agent created.', 'success');
    }
    await onRefresh();
  };

  const handleDuplicate = async (agent: AgentRecord) => {
    try {
      await apiFetch(`/api/agents/${agent.id}/duplicate`, { method: 'POST' });
      notify('Agent duplicated.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to duplicate agent.', 'error');
    }
  };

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
              {t.agents.title}
            </h1>
            <p className="text-xs text-fg-secondary hidden sm:block mt-0.5">
              {t.agents.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingAgent(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg hover:opacity-90 transition-opacity shrink-0"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{t.agents.createAgent}</span>
        </button>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6">
        {agents.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-elevated text-fg">
              <Bot className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <h2 className="text-sm font-semibold text-fg">{t.agents.emptyTitle}</h2>
            <p className="mx-auto max-w-md text-xs text-fg-secondary leading-relaxed">
              {t.agents.emptyBody}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingAgent(null);
                setModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.agents.createAgent}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map((agent) => {
              const IconComp = AGENT_ICONS[agent.avatar?.icon ?? 'bot'] ?? Bot;
              const prefProvider = providers.find((p) => p.id === agent.provider_id);

              return (
                <div
                  key={agent.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs hover:border-border-strong transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-elevated text-fg">
                          <IconComp className="h-5 w-5" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-fg">{agent.name}</h3>
                          <div className="flex items-center gap-2 text-[10px] text-fg-muted mt-0.5">
                            <span className="uppercase">{agent.status}</span>
                            {agent.model && (
                              <span className="font-mono truncate" dir="ltr">
                                · {agent.model}
                              </span>
                            )}
                            {prefProvider && <span>· {prefProvider.name}</span>}
                          </div>
                        </div>
                      </div>
                    </div>

                    {agent.description && (
                      <p className="text-xs text-fg-secondary leading-relaxed line-clamp-2">
                        {agent.description}
                      </p>
                    )}

                    {agent.tools.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {agent.tools.map((tk) => (
                          <span
                            key={tk}
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-[10px] font-mono text-fg-secondary"
                          >
                            <Wrench className="h-2.5 w-2.5" />
                            <span>{tk}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExecutingAgent(agent)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg hover:opacity-90"
                      >
                        <Play className="h-3 w-3" />
                        <span>{t.agents.runTask}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onStartAgentChat(agent)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-fg hover:border-border-strong"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>{t.agents.chatWithAgent}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDuplicate(agent)}
                        title={t.agents.duplicate}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAgent(agent);
                          setModalOpen(true);
                        }}
                        title={t.common.edit}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(agent)}
                        title={t.common.delete}
                        className="rounded-lg border border-border bg-elevated p-1.5 text-fg-secondary hover:text-fg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AgentModal
        open={modalOpen}
        agent={editingAgent}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        providers={providers}
        models={models}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <ExecutionDrawer
        open={Boolean(executingAgent)}
        agent={executingAgent}
        workspaceId={activeWorkspaceId}
        onClose={() => setExecutingAgent(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.common.delete}
        message={`Delete agent "${deleteTarget?.name}" and its execution history?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await apiFetch(`/api/agents/${deleteTarget.id}`, { method: 'DELETE' });
            notify('Agent deleted.', 'info');
            setDeleteTarget(null);
            await onRefresh();
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
          }
        }}
      />
    </div>
  );
}

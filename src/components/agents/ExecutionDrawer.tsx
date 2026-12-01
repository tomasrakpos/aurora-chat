'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Square,
  X,
} from 'lucide-react';
import { MarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n';
import { apiFetch, getAuthHeaders } from '@/lib/api-client';
import { formatRelativeTime } from '@/lib/utils';
import type { AgentExecutionRecord, AgentRecord } from '@/types/domain';

const TERMINAL_STATES = new Set(['completed', 'failed', 'cancelled', 'waiting_for_user']);

export function ExecutionDrawer({
  open,
  agent,
  workspaceId,
  onClose,
}: {
  open: boolean;
  agent: AgentRecord | null;
  workspaceId: string | null;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [taskPrompt, setTaskPrompt] = useState('');
  const [launching, setLaunching] = useState(false);
  const [activeExec, setActiveExec] = useState<AgentExecutionRecord | null>(null);
  const [history, setHistory] = useState<AgentExecutionRecord[]>([]);

  const loadHistory = async (targetAgentId: string) => {
    try {
      const res = await apiFetch<{ executions: AgentExecutionRecord[] }>(
        `/api/executions?agentId=${targetAgentId}`,
      );
      setHistory(res.executions);
      if (!activeExec && res.executions[0]) {
        const detailed = await apiFetch<{ execution: AgentExecutionRecord }>(
          `/api/executions/${res.executions[0].id}`,
        );
        setActiveExec(detailed.execution);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (open && agent) {
      setActiveExec(null);
      setTaskPrompt('');
      loadHistory(agent.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, agent?.id]);

  // Subscribe via SSE stream while an execution is non-terminal
  useEffect(() => {
    if (!open || !activeExec || TERMINAL_STATES.has(activeExec.status)) return;

    let cancelled = false;
    const controller = new AbortController();

    const followStream = async () => {
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch(`/api/executions/${activeExec.id}/stream`, {
          headers: authHeaders,
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const line = frame
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const json = JSON.parse(line.slice(5).trim()) as {
              execution?: AgentExecutionRecord;
            };
            if (json.execution && !cancelled) {
              setActiveExec(json.execution);
              if (TERMINAL_STATES.has(json.execution.status) && agent) {
                loadHistory(agent.id);
              }
            }
          }
        }
      } catch {
        // Fallback single fetch
      }
    };

    followStream();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeExec?.id, activeExec?.status]);

  if (!open || !agent) return null;

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskPrompt.trim()) return;
    setLaunching(true);
    try {
      const res = await apiFetch<{ execution: AgentExecutionRecord }>(
        `/api/agents/${agent.id}/execute`,
        {
          method: 'POST',
          body: JSON.stringify({
            task: taskPrompt.trim(),
            workspaceId,
            locale,
            background: true,
          }),
        },
      );
      setActiveExec(res.execution);
      setTaskPrompt('');
      await loadHistory(agent.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to start execution.', 'error');
    } finally {
      setLaunching(false);
    }
  };

  const handleCancel = async () => {
    if (!activeExec) return;
    try {
      const res = await apiFetch<{ execution: AgentExecutionRecord }>(
        `/api/executions/${activeExec.id}/cancel`,
        { method: 'POST' },
      );
      setActiveExec(res.execution);
      await loadHistory(agent.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cancel failed.', 'error');
    }
  };

  const isRunning = Boolean(activeExec && !TERMINAL_STATES.has(activeExec.status));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-s border-border-strong bg-surface shadow-modal">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-fg">
              {t.agents.executionTitle} · {agent.name}
            </h3>
            <p className="text-[11px] text-fg-muted mt-0.5">
              Lifecycle: queued → initializing → planning → using_tool → executing → processing → completed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-elevated hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Task Launcher */}
          <form onSubmit={handleLaunch} className="space-y-2.5">
            <label className="block text-xs font-medium text-fg-secondary">
              {t.agents.taskPromptLabel}
            </label>
            <textarea
              rows={3}
              value={taskPrompt}
              onChange={(e) => setTaskPrompt(e.target.value)}
              dir="auto"
              placeholder={t.agents.taskPromptPlaceholder}
              className="w-full rounded-xl border border-border bg-elevated p-3 text-xs text-fg leading-relaxed focus:border-border-strong focus:outline-none resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              {isRunning && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-elevated px-3.5 py-2 text-xs font-medium text-fg hover:bg-subtle"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>{t.agents.cancelExecution}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={launching || !taskPrompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50"
              >
                {launching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{t.agents.launchExecution}</span>
              </button>
            </div>
          </form>

          {/* Active Execution Telemetry */}
          {activeExec && (
            <div className="rounded-xl border border-border bg-elevated/40 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {activeExec.status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 text-fg" />
                  ) : activeExec.status === 'failed' ? (
                    <AlertCircle className="h-4 w-4 text-fg" />
                  ) : (
                    <Activity
                      className={`h-4 w-4 text-fg ${isRunning ? 'animate-pulse-subtle' : ''}`}
                    />
                  )}
                  <span className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-[10px] uppercase text-fg">
                    {activeExec.status}
                  </span>
                </div>
                <span className="font-mono text-xs text-fg-muted" dir="ltr">
                  {activeExec.progress}%
                </span>
              </div>

              <div className="text-xs font-medium text-fg" dir="auto">
                {activeExec.current_step}
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full bg-fg transition-all duration-300"
                  style={{ width: `${Math.max(5, activeExec.progress)}%` }}
                />
              </div>

              {/* Event Log */}
              {activeExec.events && activeExec.events.length > 0 && (
                <div className="space-y-1.5 border-t border-border pt-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                    Execution Event Log
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {activeExec.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start gap-2 text-[11px] text-fg-secondary"
                      >
                        <span className="font-mono text-[10px] text-fg-muted shrink-0 mt-0.5" dir="ltr">
                          #{ev.seq}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-fg" dir="auto">
                            {ev.label}
                          </div>
                          {ev.detail && (
                            <div className="text-[10px] text-fg-muted truncate" dir="auto">
                              {ev.detail}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeExec.error && (
                <div className="rounded-lg border border-border-strong bg-surface p-3 text-xs text-fg">
                  {activeExec.error}
                </div>
              )}

              {activeExec.result && (
                <div className="border-t border-border pt-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted mb-2">
                    Agent Output
                  </div>
                  <div className="rounded-xl border border-border bg-surface p-4">
                    <MarkdownRenderer content={activeExec.result} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Execution History List */}
          {history.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-fg">{t.agents.history}</div>
              <div className="space-y-1.5">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={async () => {
                      const detailed = await apiFetch<{ execution: AgentExecutionRecord }>(
                        `/api/executions/${item.id}`,
                      );
                      setActiveExec(detailed.execution);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-start text-xs transition-colors ${
                      activeExec?.id === item.id
                        ? 'border-border-strong bg-elevated text-fg'
                        : 'border-border bg-surface text-fg-secondary hover:bg-elevated'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-fg" dir="auto">
                        {item.task}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-fg-muted">
                        <Clock className="h-3 w-3" />
                        <span>{formatRelativeTime(item.created_at, locale)}</span>
                      </div>
                    </div>
                    <span className="rounded border border-border px-2 py-0.5 font-mono text-[10px] uppercase shrink-0">
                      {item.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

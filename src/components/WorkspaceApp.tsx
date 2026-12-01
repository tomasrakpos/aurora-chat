'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthView } from '@/components/auth/AuthView';
import { AgentsView } from '@/components/agents/AgentsView';
import { ChatView } from '@/components/chat/ChatView';
import { isProviderOperationalForRouting } from '@/components/chat/ModelSelector';
import type { LiveTaskStatus } from '@/components/chat/TaskStatusBanner';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { Sidebar, type ActiveNavView } from '@/components/layout/Sidebar';
import { ProvidersView } from '@/components/providers/ProvidersView';
import { SettingsView } from '@/components/settings/SettingsView';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useTheme } from '@/components/ui/ThemeProvider';
import { useToast } from '@/components/ui/Toast';
import { UsageView } from '@/components/usage/UsageView';
import { WorkspaceModal } from '@/components/workspaces/WorkspaceModal';
import { useI18n } from '@/i18n';
import {
  ApiClientError,
  apiFetch,
  getAuthHeaders,
  setLocalAuthToken,
} from '@/lib/api-client';
import type { ChatStreamEvent } from '@/server/ai/stream';
import type {
  AgentRecord,
  ConversationRecord,
  FileRecord,
  MessageRecord,
  ModelRecord,
  Profile,
  ProviderRecord,
  SuggestionRecord,
  UserSettings,
  Workspace,
} from '@/types/domain';

interface MeResponse {
  profile: Profile;
  settings: UserSettings;
  workspaces: Workspace[];
  providers: ProviderRecord[];
  models: ModelRecord[];
  agents: AgentRecord[];
  backendMode: 'supabase' | 'local';
}

export function WorkspaceApp() {
  const { t, locale, setLocale } = useI18n();
  const { setTheme } = useTheme();
  const { notify } = useToast();

  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [backendMode, setBackendMode] = useState<'supabase' | 'local_sandbox'>('supabase');

  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);

  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [models, setModels] = useState<ModelRecord[]>([]);
  const [agents, setAgents] = useState<AgentRecord[]>([]);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationRecord | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionRecord[]>([]);

  const [activeView, setActiveView] = useState<ActiveNavView>('chat');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(2048);

  const [composerText, setComposerText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<FileRecord[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveTaskStatus, setLiveTaskStatus] = useState<LiveTaskStatus | null>(null);

  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState<Workspace | null>(null);
  const [deleteConvTarget, setDeleteConvTarget] = useState<ConversationRecord | null>(null);

  const streamAbortRef = useRef<AbortController | null>(null);

  // Resolve optimal operational provider & model whenever providers/models/workspace change
  useEffect(() => {
    const operational = providers.filter(isProviderOperationalForRouting);
    if (operational.length === 0) {
      setSelectedProviderId(null);
      setSelectedModelId(null);
      return;
    }

    const currentValid = operational.find((p) => p.id === selectedProviderId);
    const chosenProvider =
      currentValid ??
      operational.find((p) => p.id === activeWorkspace?.default_provider_id) ??
      operational.find((p) => p.id === settings?.default_provider_id) ??
      operational[0]!;

    const enabledModels = models.filter(
      (m) => m.provider_id === chosenProvider.id && m.is_enabled,
    );

    const currentModelValid = enabledModels.find((m) => m.model_id === selectedModelId);
    const chosenModel =
      currentModelValid?.model_id ??
      (chosenProvider.id === activeWorkspace?.default_provider_id &&
      activeWorkspace?.default_model &&
      enabledModels.some((m) => m.model_id === activeWorkspace.default_model)
        ? activeWorkspace.default_model
        : null) ??
      (chosenProvider.default_model &&
      enabledModels.some((m) => m.model_id === chosenProvider.default_model)
        ? chosenProvider.default_model
        : null) ??
      enabledModels[0]?.model_id ??
      null;

    if (chosenProvider.id !== selectedProviderId) {
      setSelectedProviderId(chosenProvider.id);
    }
    if (chosenModel !== selectedModelId) {
      setSelectedModelId(chosenModel);
    }
  }, [
    providers,
    models,
    activeWorkspace?.default_provider_id,
    activeWorkspace?.default_model,
    settings?.default_provider_id,
    selectedProviderId,
    selectedModelId,
  ]);

  const loadWorkspaceConversations = useCallback(
    async (wsId: string, search?: string) => {
      try {
        const params = new URLSearchParams({
          workspaceId: wsId,
          includeArchived: 'true',
        });
        if (search?.trim()) params.set('search', search.trim());
        const res = await apiFetch<{ conversations: ConversationRecord[] }>(
          `/api/conversations?${params.toString()}`,
        );
        setConversations(res.conversations);
      } catch {
        // ignore
      }
    },
    [],
  );

  const bootstrapSession = useCallback(async () => {
    setBootError(null);
    try {
      // Health is best-effort: never let it block the session bootstrap.
      await fetch('/api/health')
        .then((r) => r.json())
        .then((health) => {
          if (health?.backendMode) setBackendMode(health.backendMode);
        })
        .catch(() => undefined);

      const data = await apiFetch<MeResponse>('/api/me');
      setProfile(data.profile);
      setSettings(data.settings);
      setWorkspaces(data.workspaces);
      setProviders(data.providers);
      setModels(data.models);
      setAgents(data.agents);
      setSidebarCollapsed(data.settings.sidebar_collapsed);
      setTheme(data.settings.theme);
      setLocale(data.settings.locale);

      const initialWs = data.workspaces[0] ?? null;
      setActiveWorkspace((prev) =>
        prev && data.workspaces.some((w) => w.id === prev.id) ? prev : initialWs,
      );
      if (initialWs) {
        await loadWorkspaceConversations(initialWs.id);
      }
      setAuthenticated(true);
    } catch (err) {
      setAuthenticated(false);
      // A 401 simply means "not signed in yet" → show the login form.
      // Anything else (timeout, outage, rejected session) is surfaced with Retry / Sign out.
      if (err instanceof ApiClientError) {
        if (err.status !== 401) {
          setBootError(err.message || t.auth.bootFailed);
        }
      } else {
        setBootError(err instanceof Error ? err.message : t.auth.bootFailed);
      }
    } finally {
      setBooting(false);
    }
  }, [loadWorkspaceConversations, setLocale, setTheme, t.auth.bootFailed, t.auth.sessionNotAccepted]);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  // Keyboard shortcut Cmd/Ctrl + K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (authenticated && activeWorkspace) {
      loadWorkspaceConversations(activeWorkspace.id, searchQuery);
    }
  }, [authenticated, activeWorkspace, searchQuery, loadWorkspaceConversations]);

  const loadConversationMessages = async (conv: ConversationRecord) => {
    setActiveConversation(conv);
    setSelectedAgentId(conv.agent_id ?? null);
    setLoadingMessages(true);
    try {
      const res = await apiFetch<{
        messages: MessageRecord[];
        suggestions: SuggestionRecord[];
      }>(`/api/conversations/${conv.id}/messages`);
      setMessages(res.messages);
      setSuggestions(res.suggestions);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load messages.', 'error');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversation(null);
    setMessages([]);
    setSuggestions([]);
    setLiveTaskStatus(null);
    setComposerText('');
    setAttachedFiles([]);
  };

  const handleSignOut = async () => {
    try {
      // Clears the httpOnly session cookies set by /api/auth/session.
      await fetch('/api/auth/session', { method: 'DELETE', credentials: 'same-origin' }).catch(
        () => undefined,
      );
      if (backendMode === 'local_sandbox') {
        await fetch('/api/auth/local', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'signout' }),
        }).catch(() => undefined);
      }
    } finally {
      setLocalAuthToken(null);
      setAuthenticated(false);
      setBootError(null);
      setProfile(null);
      setConversations([]);
      setMessages([]);
    }
  };

  const handleUploadFiles = async (fileList: FileList) => {
    setIsUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const fd = new FormData();
        fd.append('file', file);
        if (activeWorkspace) fd.append('workspaceId', activeWorkspace.id);
        if (activeConversation) fd.append('conversationId', activeConversation.id);

        const res = await apiFetch<{ file: FileRecord }>('/api/files', {
          method: 'POST',
          body: fd,
        });
        setAttachedFiles((prev) => [...prev, res.file]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File upload failed.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const executeChatStream = async (options: {
    content: string;
    regenerateMessageId?: string;
    skipUserInsert?: boolean;
  }) => {
    if (!activeWorkspace) return;
    if (!selectedProviderId || !selectedModelId) {
      notify('Please connect and select an operational AI model first.', 'error');
      setActiveView('providers');
      return;
    }

    let targetConv = activeConversation;
    if (!targetConv) {
      const created = await apiFetch<{ conversation: ConversationRecord }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          title: 'New conversation',
          agentId: selectedAgentId,
        }),
      });
      targetConv = created.conversation;
      setActiveConversation(targetConv);
      setConversations((prev) => [targetConv!, ...prev]);
    }

    const fileIds = attachedFiles.map((f) => f.id);
    setAttachedFiles([]);
    setSuggestions([]);
    setIsStreaming(true);

    const abortController = new AbortController();
    streamAbortRef.current = abortController;

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          conversationId: targetConv.id,
          workspaceId: activeWorkspace.id,
          providerId: selectedProviderId,
          model: selectedModelId,
          content: options.content,
          agentId: selectedAgentId,
          temperature,
          maxTokens,
          fileIds,
          regenerateMessageId: options.regenerateMessageId,
          skipUserInsert: Boolean(options.skipUserInsert),
          locale,
        }),
        signal: abortController.signal,
      });

      if (!res.ok || !res.body) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        throw new Error(errJson.error?.message || `Chat request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamingAssistantId = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const dataLine = frame.split('\n').find((l) => l.startsWith('data:'));
          if (!dataLine) continue;
          const evt = JSON.parse(dataLine.slice(5).trim()) as ChatStreamEvent;

          if (evt.type === 'task_status') {
            setLiveTaskStatus({
              stage: evt.stage,
              label: evt.label,
              progress: evt.progress,
            });
          } else if (evt.type === 'user_message') {
            setMessages((prev) => [...prev, evt.message]);
          } else if (evt.type === 'assistant_start') {
            streamingAssistantId = evt.messageId;
            setMessages((prev) => [
              ...prev,
              {
                id: evt.messageId,
                conversation_id: targetConv!.id,
                role: 'assistant',
                content: '',
                provider_id: evt.providerId,
                model: evt.model,
                status: 'streaming',
                prompt_tokens: null,
                completion_tokens: null,
                duration_ms: null,
                metadata: {},
                edited_at: null,
                created_at: new Date().toISOString(),
              },
            ]);
          } else if (evt.type === 'delta') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingAssistantId
                  ? { ...m, content: m.content + evt.text }
                  : m,
              ),
            );
          } else if (evt.type === 'suggestions') {
            setSuggestions(evt.items);
          } else if (evt.type === 'done') {
            setMessages((prev) =>
              prev.map((m) => (m.id === evt.message.id ? evt.message : m)),
            );
            if (evt.conversationTitle) {
              setActiveConversation((prev) =>
                prev ? { ...prev, title: evt.conversationTitle! } : prev,
              );
              loadWorkspaceConversations(activeWorkspace.id, searchQuery);
            }
            setTimeout(() => setLiveTaskStatus(null), 1600);
          } else if (evt.type === 'error') {
            notify(evt.message, 'error');
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingAssistantId
                  ? {
                      ...m,
                      status: 'error',
                      metadata: { ...m.metadata, error: evt.message },
                    }
                  : m,
              ),
            );
            setLiveTaskStatus(null);
          }
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        notify(err instanceof Error ? err.message : 'Streaming failed.', 'error');
      }
      setLiveTaskStatus(null);
    } finally {
      setIsStreaming(false);
      streamAbortRef.current = null;
    }
  };

  const handleSendMessage = async (overridePrompt?: string) => {
    const content = (overridePrompt ?? composerText).trim();
    if (!content || isStreaming) return;
    if (!overridePrompt) setComposerText('');
    await executeChatStream({ content });
  };

  const handleEditResubmit = async (messageId: string, newContent: string) => {
    try {
      await apiFetch(`/api/messages/${messageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: newContent, truncateAfter: true }),
      });
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === messageId);
        if (idx === -1) return prev;
        const updated = { ...prev[idx]!, content: newContent, edited_at: new Date().toISOString() };
        return [...prev.slice(0, idx), updated];
      });
      await executeChatStream({ content: newContent, skipUserInsert: true });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to edit message.', 'error');
    }
  };

  const handleRegenerate = async (assistantMessageId: string) => {
    const idx = messages.findIndex((m) => m.id === assistantMessageId);
    if (idx <= 0) return;
    const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
    if (!prevUser) return;

    setMessages((prev) => prev.slice(0, idx));
    await executeChatStream({
      content: prevUser.content,
      regenerateMessageId: assistantMessageId,
      skipUserInsert: true,
    });
  };

  const handleTriggerSuggestion = async (s: SuggestionRecord) => {
    apiFetch(`/api/suggestions/${s.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'accepted' }),
    }).catch(() => undefined);
    setSuggestions((prev) => prev.filter((item) => item.id !== s.id));

    if (s.action.type === 'prompt') {
      await handleSendMessage(s.action.prompt);
    } else if (s.action.type === 'navigate') {
      setActiveView(s.action.view);
    } else if (s.action.type === 'create_workspace') {
      setEditingWorkspace(null);
      setWsModalOpen(true);
    } else if (s.action.type === 'create_agent') {
      setActiveView('agents');
    }
  };

  const handleDismissSuggestion = (id: string) => {
    setSuggestions((prev) => prev.filter((item) => item.id !== id));
    apiFetch(`/api/suggestions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'dismissed' }),
    }).catch(() => undefined);
  };

  const handleStartAgentChat = (agent: AgentRecord) => {
    handleNewChat();
    setSelectedAgentId(agent.id);
    if (agent.provider_id && agent.model) {
      setSelectedProviderId(agent.provider_id);
      setSelectedModelId(agent.model);
    }
    setTemperature(agent.temperature);
    setMaxTokens(agent.max_tokens);
    setActiveView('chat');
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-fg">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 rounded-full border-2 border-border-strong border-t-fg animate-spin" />
          <span className="text-xs text-fg-muted">Initializing Aurora Workspace…</span>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6 text-fg">
        <div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-6">
          <div className="space-y-1.5 text-center">
            <h1 className="text-sm font-semibold tracking-tight">{t.auth.bootFailed}</h1>
            <p className="text-xs leading-relaxed text-fg-secondary">{bootError}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setBooting(true);
                void bootstrapSession();
              }}
              className="flex-1 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-fg transition-opacity hover:opacity-90"
            >
              {t.auth.retry}
            </button>
            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-fg-secondary transition-colors hover:bg-elevated hover:text-fg"
            >
              {t.nav.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!authenticated || !profile || !settings) {
    return (
      <AuthView
        backendMode={backendMode}
        onAuthenticated={() => {
          setBooting(true);
          bootstrapSession();
        }}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-fg">
      <Sidebar
        profile={profile}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={(ws) => {
          setActiveWorkspace(ws);
          handleNewChat();
        }}
        onOpenCreateWorkspace={() => {
          setEditingWorkspace(null);
          setWsModalOpen(true);
        }}
        onOpenEditWorkspace={(ws) => {
          setEditingWorkspace(ws);
          setWsModalOpen(true);
        }}
        conversations={conversations}
        activeConversationId={activeConversation?.id ?? null}
        onSelectConversation={loadConversationMessages}
        onNewChat={handleNewChat}
        onRenameConversation={async (id, title) => {
          await apiFetch(`/api/conversations/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ title }),
          });
          if (activeConversation?.id === id) {
            setActiveConversation((prev) => (prev ? { ...prev, title } : prev));
          }
          if (activeWorkspace) loadWorkspaceConversations(activeWorkspace.id, searchQuery);
        }}
        onTogglePinConversation={async (conv) => {
          await apiFetch(`/api/conversations/${conv.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ pinned: !conv.pinned }),
          });
          if (activeWorkspace) loadWorkspaceConversations(activeWorkspace.id, searchQuery);
        }}
        onToggleArchiveConversation={async (conv) => {
          await apiFetch(`/api/conversations/${conv.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ archived: !conv.archived }),
          });
          if (activeConversation?.id === conv.id && !conv.archived) {
            handleNewChat();
          }
          if (activeWorkspace) loadWorkspaceConversations(activeWorkspace.id, searchQuery);
        }}
        onDeleteConversation={(conv) => setDeleteConvTarget(conv)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showArchived={showArchived}
        onToggleShowArchived={() => setShowArchived((v) => !v)}
        agents={agents}
        onStartAgentChat={handleStartAgentChat}
        providers={providers}
        activeView={activeView}
        onChangeView={setActiveView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => {
          const next = !sidebarCollapsed;
          setSidebarCollapsed(next);
          apiFetch('/api/me', {
            method: 'PATCH',
            body: JSON.stringify({ sidebarCollapsed: next }),
          }).catch(() => undefined);
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onSignOut={handleSignOut}
      />

      {activeView === 'chat' && (
        <ChatView
          workspace={activeWorkspace}
          conversation={activeConversation}
          messages={messages}
          loadingMessages={loadingMessages}
          composerText={composerText}
          onChangeComposerText={setComposerText}
          onSendMessage={handleSendMessage}
          onStopStream={() => streamAbortRef.current?.abort()}
          isStreaming={isStreaming}
          liveTaskStatus={liveTaskStatus}
          suggestions={suggestions}
          onTriggerSuggestion={handleTriggerSuggestion}
          onDismissSuggestion={handleDismissSuggestion}
          onEditResubmit={handleEditResubmit}
          onRegenerate={handleRegenerate}
          onRetry={(failedMsg) => handleRegenerate(failedMsg.id)}
          attachedFiles={attachedFiles}
          isUploading={isUploading}
          onUploadFiles={handleUploadFiles}
          onRemoveFile={(fid) => setAttachedFiles((prev) => prev.filter((f) => f.id !== fid))}
          providers={providers}
          models={models}
          selectedProviderId={selectedProviderId}
          selectedModelId={selectedModelId}
          onSelectModel={(pid, mid) => {
            setSelectedProviderId(pid);
            setSelectedModelId(mid);
          }}
          agents={agents}
          selectedAgentId={selectedAgentId}
          onSelectAgent={setSelectedAgentId}
          temperature={temperature}
          onChangeTemperature={setTemperature}
          maxTokens={maxTokens}
          onChangeMaxTokens={setMaxTokens}
          onOpenProviders={() => setActiveView('providers')}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      )}

      {activeView === 'providers' && (
        <ProvidersView
          providers={providers}
          models={models}
          onRefresh={bootstrapSession}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      )}

      {activeView === 'agents' && (
        <AgentsView
          agents={agents}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspace?.id ?? null}
          providers={providers}
          models={models}
          onRefresh={bootstrapSession}
          onStartAgentChat={handleStartAgentChat}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      )}

      {activeView === 'usage' && (
        <UsageView onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />
      )}

      {activeView === 'settings' && (
        <SettingsView
          profile={profile}
          settings={settings}
          providers={providers}
          models={models}
          onRefresh={bootstrapSession}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      )}

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        conversations={conversations}
        agents={agents}
        onSelectConversation={loadConversationMessages}
        onSelectAgent={handleStartAgentChat}
        onNewChat={handleNewChat}
        onNavigate={setActiveView}
      />

      <WorkspaceModal
        open={wsModalOpen}
        workspace={editingWorkspace}
        providers={providers}
        models={models}
        canDelete={workspaces.length > 1}
        onClose={() => setWsModalOpen(false)}
        onSave={async (data) => {
          if (editingWorkspace) {
            const res = await apiFetch<{ workspace: Workspace }>(
              `/api/workspaces/${editingWorkspace.id}`,
              {
                method: 'PATCH',
                body: JSON.stringify(data),
              },
            );
            setActiveWorkspace(res.workspace);
          } else {
            const res = await apiFetch<{ workspace: Workspace }>('/api/workspaces', {
              method: 'POST',
              body: JSON.stringify(data),
            });
            setActiveWorkspace(res.workspace);
            handleNewChat();
          }
          await bootstrapSession();
        }}
        onDelete={async (ws) => {
          await apiFetch(`/api/workspaces/${ws.id}`, { method: 'DELETE' });
          setWsModalOpen(false);
          const remaining = workspaces.filter((w) => w.id !== ws.id);
          setActiveWorkspace(remaining[0] ?? null);
          handleNewChat();
          await bootstrapSession();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteConvTarget)}
        title="Delete Conversation"
        message={`Delete "${deleteConvTarget?.title}"? All messages in this conversation will be permanently removed.`}
        onCancel={() => setDeleteConvTarget(null)}
        onConfirm={async () => {
          if (!deleteConvTarget) return;
          await apiFetch(`/api/conversations/${deleteConvTarget.id}`, { method: 'DELETE' });
          if (activeConversation?.id === deleteConvTarget.id) {
            handleNewChat();
          }
          setDeleteConvTarget(null);
          if (activeWorkspace) loadWorkspaceConversations(activeWorkspace.id, searchQuery);
        }}
      />
    </div>
  );
}

'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles, Copy, Check, Pencil, RotateCcw, Bot, X, Wand2, ChevronRight
} from 'lucide-react';
import type { Suggestion } from '@/lib/suggestions';
import { useWorkspace } from '@/components/workspace-context';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';
import { Composer } from '@/components/composer';
import { Markdown } from '@/components/markdown';
import type { ConversationRow, MessageRow } from '@/lib/types';
import type { ModelSelection, ProviderChoice } from '@/components/model-selector';
import Link from 'next/link';

type ChatMsg = Pick<MessageRow, 'id' | 'role' | 'content' | 'status' | 'created_at' | 'model' | 'duration_ms'> & {
  streaming?: boolean;
};

export function ChatView({ conversationId }: { conversationId?: string }) {
  const router = useRouter();
  const { messages: t, locale } = useLocale();
  const toast = useToast();
  const { currentWorkspace, refreshConversations } = useWorkspace();

  const [conversation, setConversation] = useState<ConversationRow | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(!!conversationId);
  const [streaming, setStreaming] = useState(false);
  const [statusStage, setStatusStage] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderChoice[]>([]);
  const [selection, setSelection] = useState<ModelSelection | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedToBottom = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const selectionHydrated = useRef(false);

  /* ---------- data loading ---------- */

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/models');
      if (!res.ok) return;
      const { providers: rows } = await res.json();
      setProviders(rows);
    })();
    fetch('/api/agents').then((r) => r.ok ? r.json() : null).then((d) => {
      if (d?.agents) setAgents(d.agents.map((a: any) => ({ id: a.id, name: a.name })));
    }).catch(() => undefined);
  }, []);

  // Hydrate the model selection once providers are known.
  useEffect(() => {
    if (selectionHydrated.current) return;
    const available = providers.filter((p) => p.models.length > 0);
    if (available.length === 0) return;
    selectionHydrated.current = true;

    let initial: ModelSelection | null = null;
    try {
      const stored = window.localStorage.getItem('aurora:model-selection');
      if (stored) {
        const parsed = JSON.parse(stored) as ModelSelection;
        if (available.some((p) => p.id === parsed.providerId && p.models.some((m) => m.model_id === parsed.model))) {
          initial = parsed;
        }
      }
    } catch { /* ignore */ }

    if (!initial) {
      const first = available[0];
      const preferred = first.default_model && first.models.find((m) => m.model_id === first.default_model)
        ? first.default_model
        : first.models[0].model_id;
      initial = { providerId: first.id, model: preferred };
    }
    setSelection(initial);
  }, [providers]);

  const changeSelection = useCallback((sel: ModelSelection) => {
    setSelection(sel);
    try {
      window.localStorage.setItem('aurora:model-selection', JSON.stringify(sel));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!conversationId) return;
    setLoading(true);
    (async () => {
      const res = await fetch(`/api/conversations/${conversationId}`);
      if (!res.ok) {
        toast('Conversation not found', 'error');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setConversation(data.conversation);
      setMessages(data.messages.map((m: MessageRow) => ({ ...m })));
      setLoading(false);
    })();
  }, [conversationId, toast]);

  // Pending prompt hand-off from the /chat → /chat/[id] redirect.
  useEffect(() => {
    if (!conversationId || loading || !selection) return;
    const key = `aurora:pending:${conversationId}`;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    window.sessionStorage.removeItem(key);
    try {
      const { content, fileIds } = JSON.parse(raw);
      void streamRequest({ conversation_id: conversationId, content, provider_id: selection.providerId, model: selection.model, file_ids: fileIds });
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, loading, selection]);

  /* ---------- streaming ---------- */

  const streamRequest = useCallback(async (payload: Record<string, unknown>) => {
    setStreaming(true);
    setChatError(null);
    setSuggestions([]);
    setStatusStage('Understanding your request…');

    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = `stream-${Date.now()}`;
    setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '', status: 'streaming', created_at: new Date().toISOString(), model: null, duration_ms: null, streaming: true }]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      const handleEvent = (event: string, data: any) => {
        if (event === 'status') {
          setStatusStage(data.stage);
        } else if (event === 'token') {
          accumulated += data.content;
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m)));
        } else if (event === 'done') {
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, id: data.message_id ?? m.id, content: data.content ?? accumulated, status: 'complete', streaming: false, duration_ms: data.duration_ms ?? null } : m)));
          if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
        } else if (event === 'error') {
          if (data.cancelled) {
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, status: 'cancelled', streaming: false } : m)));
          } else {
            setChatError(data.message ?? 'Provider error');
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, status: 'error', streaming: false } : m)));
          }
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const lines = frame.split('\n');
          let event = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) {
            try {
              handleEvent(event, JSON.parse(dataLine));
            } catch { /* ignore malformed frame */ }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, status: 'cancelled', streaming: false } : m)));
      } else {
        setChatError((err as Error).message);
        setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, status: 'error', streaming: false } : m)));
      }
    } finally {
      setStreaming(false);
      setStatusStage(null);
      abortRef.current = null;
      refreshConversations();
    }
  }, [refreshConversations]);

  const handleSend = useCallback(async (text: string, fileIds: string[]) => {
    if (!currentWorkspace) {
      toast('No workspace available', 'error');
      return;
    }
    if (!conversationId) {
      // Create the conversation, hand the prompt over, then navigate.
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: currentWorkspace.id, title: text.slice(0, 64) || 'New conversation' })
      });
      if (!res.ok) {
        toast('Failed to create conversation', 'error');
        return;
      }
      const { conversation: created } = await res.json();
      window.sessionStorage.setItem(`aurora:pending:${created.id}`, JSON.stringify({ content: text, fileIds }));
      refreshConversations();
      router.push(`/chat/${created.id}`);
      return;
    }

    const userLocalId = `local-${Date.now()}`;
    setMessages((prev) => [...prev, { id: userLocalId, role: 'user', content: text, status: 'complete', created_at: new Date().toISOString(), model: null, duration_ms: null }]);
    if (!selection) {
      toast('Choose a model first — connect a provider if none is available', 'error');
      return;
    }
    await streamRequest({
      conversation_id: conversationId,
      content: text,
      provider_id: selection.providerId,
      model: selection.model,
      file_ids: fileIds
    });
  }, [currentWorkspace, conversationId, refreshConversations, router, selection, streamRequest, toast]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleRegenerate = useCallback(async () => {
    if (!conversationId || streaming || !selection) return;
    setMessages((prev) => {
      const lastAssistantIdx = [...prev].reverse().findIndex((m) => m.role === 'assistant');
      if (lastAssistantIdx === -1) return prev;
      const idx = prev.length - 1 - lastAssistantIdx;
      return prev.slice(0, idx);
    });
    await streamRequest({
      conversation_id: conversationId,
      regenerate: true,
      provider_id: selection.providerId,
      model: selection.model
    });
  }, [conversationId, selection, streamRequest, streaming]);

  const handleEditSave = useCallback(async (id: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) return;
    await fetch(`/api/messages/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: trimmed })
    });
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: trimmed } : m)));
    setEditingId(null);
    await handleRegenerate();
  }, [editValue, handleRegenerate]);

  const copyMessage = useCallback(async (id: string, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  }, []);

  /* ---------- scroll behavior ---------- */

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    pinnedToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && pinnedToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, statusStage]);

  /* ---------- suggestion actions ---------- */

  const runSuggestion = useCallback((s: Suggestion) => {
    setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
    if (s.action.kind === 'send_message') {
      void handleSend(s.action.text, []);
    } else if (s.action.kind === 'navigate') {
      router.push(s.action.href);
    } else if (s.action.kind === 'create_agent') {
      router.push('/agents?new=1');
    }
  }, [handleSend, router]);

  /* ---------- derived ---------- */

  const agentName = conversation?.agent_id ? agents.find((a) => a.id === conversation.agent_id)?.name : null;
  const isEmpty = !loading && messages.length === 0;
  const hasAnyProvider = providers.length > 0;
  const disabledReason = !hasAnyProvider
    ? (locale === 'fa' ? 'برای شروع، یک ارائه‌دهنده هوش مصنوعی متصل کنید.' : 'Connect an AI provider to start chatting.')
    : providers.every((p) => p.models.length === 0)
      ? (locale === 'fa' ? 'هیچ مدل فعالی نیست — در صفحه ارائه‌دهندگان، مدل‌های رایگان را فعال کنید.' : 'No enabled models — open Providers and enable a free model.')
      : null;

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 5 ? 'Working late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  }, []);

  const starters = useMemo(() => [
    { label: 'Draft a product brief', prompt: 'Draft a one-page product brief for a B2B analytics add-on. Include goals, scope, and risks.' },
    { label: 'Explain this codebase', prompt: 'Explain how a well-structured Next.js + Supabase app is organized, and the conventions I should follow.' },
    { label: 'Design an agent', prompt: 'Help me design an AI agent for triaging customer support tickets. What tools and instructions should it have?' },
    { label: 'Analyze a document', prompt: 'I will paste a document next. Summarize it, extract key decisions, and list open questions.' }
  ], []);

  return (
    <div className="flex flex-col h-full bg-ink-bg">
      {/* Conversation header */}
      <header className="shrink-0 h-12 border-b border-ink-border flex items-center gap-3 px-4 bg-ink-bg/80 backdrop-blur">
        {agentName && (
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary border border-ink-border rounded-full px-2.5 py-1">
            <Bot className="h-3.5 w-3.5" strokeWidth={1.5} /> {agentName}
          </span>
        )}
        <div className="flex-1 min-w-0 text-center">
          <span className="font-display text-[15px] tracking-tight text-ink-text/90 truncate">{conversation?.title ?? 'New conversation'}</span>
        </div>
        <div className="w-8" />
      </header>

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-3">
                <div className="skeleton h-4 w-24" />
                <div className="skeleton h-20 w-full" />
              </div>
            ))}
          </div>
        ) : isEmpty ? (
          <div className="h-full flex flex-col items-center justify-center px-4 pb-16 sm:pb-24">
            <div className="brand-tile h-14 w-14 rounded-2xl flex items-center justify-center mb-6">
              <Sparkles className="h-6 w-6" strokeWidth={1.5} />
            </div>
            <span className="eyebrow mb-3">Aurora Workspace</span>
            <h1 className="font-display font-medium text-[28px] sm:text-4xl tracking-tight text-center leading-[1.1]">{greeting}.</h1>
            <p className="mt-3 text-sm text-ink-secondary text-center max-w-md leading-relaxed">{t.chat.emptySubtitle}</p>
            <div className="mt-8 w-full max-w-xl panel overflow-hidden">
              <div className="px-5 pt-4 pb-2 flex items-center justify-between">
                <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-ink-muted">Suggested openings</span>
                <span className="h-px flex-1 mx-4 bg-[rgb(var(--gold)/0.25)]" />
              </div>
              <div className="divide-y divide-ink-border/70">
                {starters.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => void handleSend(s.prompt, [])}
                    className="group flex items-center gap-3 w-full text-start px-5 py-3.5 text-[13px] leading-snug hover:bg-[rgb(var(--gold)/0.05)] transition-colors"
                  >
                    <Wand2 className="h-4 w-4 shrink-0 text-ink-gold/80 group-hover:text-ink-gold transition-colors" strokeWidth={1.5} />
                    <span className="flex-1 text-ink-text/90 group-hover:text-ink-text transition-colors">{s.label}</span>
                    <ChevronRight className="h-4 w-4 self-center text-ink-muted opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all rtl:rotate-180" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            </div>
            {!hasAnyProvider && (
              <Link href="/providers" className="mt-6 text-sm text-ink-secondary hover:text-ink-text underline underline-offset-4 decoration-ink-border hover:decoration-ink-muted transition-colors">
                {t.chat.noProvidersCta} →
              </Link>
            )}
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
            {messages.map((m) => (
              <MessageItem
                key={m.id}
                message={m}
                editing={editingId === m.id}
                editValue={editValue}
                onEditChange={setEditValue}
                onStartEdit={() => { setEditingId(m.id); setEditValue(m.content); }}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={() => handleEditSave(m.id)}
                onCopy={() => copyMessage(m.id, m.content)}
                copied={copiedId === m.id}
                onRegenerate={handleRegenerate}
                regeneratingDisabled={streaming}
                statusStage={m.streaming ? statusStage : null}
              />
            ))}

            {chatError && (
              <div role="alert" className="rounded-xl border border-ink-danger/30 bg-ink-danger/10 px-4 py-3 text-sm flex items-start justify-between gap-4">
                <span className="text-ink-danger/90">{chatError}</span>
                <button onClick={() => setChatError(null)} aria-label="Dismiss" className="text-ink-muted hover:text-ink-text"><X className="h-4 w-4" /></button>
              </div>
            )}

            {/* Contextual suggestions */}
            {!streaming && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 animate-fade-up">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => runSuggestion(s)}
                    className="text-[12px] rounded-full border border-[rgb(var(--gold)/0.3)] bg-[rgb(var(--gold)/0.05)] hover:bg-[rgb(var(--gold)/0.1)] hover:border-[rgb(var(--gold)/0.5)] transition-all px-3 py-1.5 text-ink-secondary hover:text-ink-text"
                  >
                    {s.text}
                  </button>
                ))}
                <button onClick={() => setSuggestions([])} aria-label="Dismiss suggestions" className="p-1.5 text-ink-muted hover:text-ink-text transition-colors">
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            )}
            <div className="h-2" />
          </div>
        )}
      </div>

      {/* Composer dock */}
      <div className="shrink-0 border-t border-ink-border bg-gradient-to-t from-ink-bg via-ink-bg/95 to-transparent">
        <div className="max-w-3xl mx-auto px-4 pt-3 pb-4">
          <Composer
            providers={providers}
            selection={selection}
            onSelectionChange={changeSelection}
            onSend={(text, fileIds) => void handleSend(text, fileIds)}
            onStop={handleStop}
            streaming={streaming}
            workspaceId={currentWorkspace?.id ?? null}
            conversationId={conversationId}
            disabledReason={disabledReason}
          />
        </div>
      </div>
    </div>
  );
}

/* ============== Message item ============== */

function MessageItem({
  message,
  editing,
  editValue,
  onEditChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onCopy,
  copied,
  onRegenerate,
  regeneratingDisabled,
  statusStage
}: {
  message: ChatMsg;
  editing: boolean;
  editValue: string;
  onEditChange: (v: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onCopy: () => void;
  copied: boolean;
  onRegenerate: () => void;
  regeneratingDisabled: boolean;
  statusStage: string | null;
}) {
  const { messages: t } = useLocale();
  const isUser = message.role === 'user';
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (isUser) {
    return (
      <div className="group flex flex-col items-end">
        <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-se-md border border-[rgb(var(--gold)/0.25)] bg-[rgb(var(--gold)/0.07)] px-4 py-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.15)]">
          {editing ? (
            <div>
              <textarea
                autoFocus
                rows={Math.min(8, editValue.split('\n').length + 1)}
                value={editValue}
                onChange={(e) => onEditChange(e.target.value)}
                dir="auto"
                className="w-full bg-transparent outline-none text-[15px] resize-none"
              />
              <div className="flex items-center gap-2 mt-2 justify-end">
                <button onClick={onCancelEdit} className="text-xs text-ink-secondary hover:text-ink-text px-2 py-1">{t.chat.cancel}</button>
                <button onClick={onSaveEdit} className="text-xs bg-ink-accent text-ink-accent-fg rounded-md px-3 py-1.5 font-medium">{t.chat.save} · re-run</button>
              </div>
            </div>
          ) : (
            <p dir="auto" className="text-[15px] leading-relaxed whitespace-pre-wrap">{message.content}</p>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-[10px] text-ink-muted">{time}</span>
          <button onClick={onStartEdit} aria-label={t.chat.edit} title={t.chat.edit} className="p-1 text-ink-muted hover:text-ink-text transition-colors">
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button onClick={onCopy} aria-label={t.chat.copy} title={t.chat.copy} className="p-1 text-ink-muted hover:text-ink-text transition-colors">
            {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2} /> : <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>
    );
  }

  // Assistant
  return (
    <div className="group">
      <div className="flex items-center gap-2 mb-1.5">
        <div className="brand-tile h-6 w-6 rounded-md flex items-center justify-center">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
        </div>
        <span className="font-display text-[12px] font-semibold tracking-wide text-ink-secondary">Aurora</span>
        {message.model && <span className="text-[10px] font-mono text-ink-muted">· {message.model}</span>}
        {message.duration_ms != null && !message.streaming && (
          <span className="text-[10px] text-ink-muted">· {(message.duration_ms / 1000).toFixed(1)}s</span>
        )}
      </div>

      <div className="ps-8">
        {message.content ? (
          <div dir="auto" className="text-[15px]"><Markdown>{message.content}</Markdown></div>
        ) : message.streaming ? (
          <div className="flex items-center gap-2 text-sm text-ink-secondary py-2">
            <span className="h-2 w-2 rounded-full bg-gold dot-pulse" />
            <span className="animate-pulse2">{statusStage ?? 'Working…'}</span>
          </div>
        ) : message.status === 'error' ? (
          <p className="text-sm text-ink-danger/90 py-1">The response could not be generated. See details below and retry.</p>
        ) : null}

        {message.streaming && message.content && statusStage && (
          <p className="mt-2 text-[11px] text-ink-muted flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold dot-pulse" />
            {statusStage}
          </p>
        )}

        {message.status === 'cancelled' && (
          <p className="mt-2 text-[11px] text-ink-muted">Generation stopped.</p>
        )}
      </div>

      {!message.streaming && message.content && (
        <div className="ps-8 mt-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-[10px] text-ink-muted me-1">{time}</span>
          <button onClick={onCopy} aria-label={t.chat.copy} title={t.chat.copy} className="p-1.5 text-ink-muted hover:text-ink-text transition-colors">
            {copied ? <Check className="h-4 w-4" strokeWidth={2} /> : <Copy className="h-4 w-4" strokeWidth={1.5} />}
          </button>
          <button onClick={onRegenerate} disabled={regeneratingDisabled} aria-label={t.chat.regenerate} title={t.chat.regenerate} className="p-1.5 text-ink-muted hover:text-ink-text transition-colors disabled:opacity-40">
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      )}
    </div>
  );
}

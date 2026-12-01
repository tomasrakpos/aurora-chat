'use client';

import React, { useEffect, useState } from 'react';
import { Bot, KeyRound, MessageSquare, Plus, Search, Settings, BarChart3, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { ActiveNavView } from '@/components/layout/Sidebar';
import type { AgentRecord, ConversationRecord } from '@/types/domain';

export function CommandPalette({
  open,
  onClose,
  conversations,
  agents,
  onSelectConversation,
  onSelectAgent,
  onNewChat,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  conversations: ConversationRecord[];
  agents: AgentRecord[];
  onSelectConversation: (conv: ConversationRecord) => void;
  onSelectAgent: (agent: AgentRecord) => void;
  onNewChat: () => void;
  onNavigate: (view: ActiveNavView) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedConvs = conversations
    .filter((c) => !q || c.title.toLowerCase().includes(q))
    .slice(0, 6);
  const matchedAgents = agents
    .filter((a) => !q || a.name.toLowerCase().includes(q))
    .slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-[12vh] p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-border-strong bg-surface shadow-modal overflow-hidden"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 text-fg-muted shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.nav.searchPlaceholder}
            autoFocus
            className="flex-1 bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          <div>
            <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-fg-muted">
              Quick Actions
            </div>
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onNavigate('chat');
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg hover:bg-elevated"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.nav.newChat}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('providers');
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg hover:bg-elevated"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{t.nav.providers}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('agents');
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg hover:bg-elevated"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>{t.nav.agents}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('usage');
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg hover:bg-elevated"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{t.nav.usage}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('settings');
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg hover:bg-elevated"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t.nav.settings}</span>
            </button>
          </div>

          {matchedAgents.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-fg-muted">
                {t.nav.agents}
              </div>
              {matchedAgents.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onSelectAgent(a);
                    onClose();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg-secondary hover:bg-elevated hover:text-fg"
                >
                  <Bot className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{a.name}</span>
                </button>
              ))}
            </div>
          )}

          {matchedConvs.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-fg-muted">
                {t.nav.recent}
              </div>
              {matchedConvs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectConversation(c);
                    onNavigate('chat');
                    onClose();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-fg-secondary hover:bg-elevated hover:text-fg"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate" dir="auto">
                    {c.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

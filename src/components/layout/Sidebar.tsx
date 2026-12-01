'use client';

import React, { useState } from 'react';
import {
  Archive,
  BarChart3,
  Bot,
  Check,
  ChevronDown,
  FolderPlus,
  KeyRound,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { AuroraMark } from '@/components/brand/AuroraMark';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type {
  AgentRecord,
  ConversationRecord,
  Profile,
  ProviderRecord,
  Workspace,
} from '@/types/domain';

export type ActiveNavView = 'chat' | 'agents' | 'providers' | 'usage' | 'settings';

export function Sidebar({
  profile,
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onOpenCreateWorkspace,
  onOpenEditWorkspace,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onTogglePinConversation,
  onToggleArchiveConversation,
  onDeleteConversation,
  searchQuery,
  onSearchChange,
  showArchived,
  onToggleShowArchived,
  agents,
  onStartAgentChat,
  providers,
  activeView,
  onChangeView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenCommandPalette,
  onSignOut,
}: {
  profile: Profile;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  onSelectWorkspace: (ws: Workspace) => void;
  onOpenCreateWorkspace: () => void;
  onOpenEditWorkspace: (ws: Workspace) => void;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  onSelectConversation: (conv: ConversationRecord) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (conv: ConversationRecord) => void;
  onToggleArchiveConversation: (conv: ConversationRecord) => void;
  onDeleteConversation: (conv: ConversationRecord) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showArchived: boolean;
  onToggleShowArchived: () => void;
  agents: AgentRecord[];
  onStartAgentChat: (agent: AgentRecord) => void;
  providers: ProviderRecord[];
  activeView: ActiveNavView;
  onChangeView: (v: ActiveNavView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenCommandPalette: () => void;
  onSignOut: () => void;
}) {
  const { t } = useI18n();
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [openMenuConvId, setOpenMenuConvId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const operationalProviderCount = providers.filter(
    (p) => p.is_enabled && (p.has_credentials || p.type === 'ollama'),
  ).length;

  const pinnedList = conversations.filter((c) => c.pinned && !c.archived);
  const regularList = conversations.filter((c) => !c.pinned && !c.archived);
  const archivedList = conversations.filter((c) => c.archived);

  const navItems: Array<{
    id: ActiveNavView;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: string | number;
  }> = [
    { id: 'chat', label: t.nav.chat, icon: MessageSquare },
    { id: 'agents', label: t.nav.agents, icon: Bot, badge: agents.length || undefined },
    {
      id: 'providers',
      label: t.nav.providers,
      icon: KeyRound,
      badge: operationalProviderCount || undefined,
    },
    { id: 'usage', label: t.nav.usage, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const renderConvItem = (conv: ConversationRecord) => {
    const isActive = activeConversationId === conv.id && activeView === 'chat';
    const isEditing = editingConvId === conv.id;

    return (
      <div
        key={conv.id}
        className={cn(
          'group relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors',
          isActive
            ? 'bg-elevated text-fg font-medium border border-border'
            : 'text-fg-secondary hover:bg-subtle/60 hover:text-fg border border-transparent',
        )}
      >
        {isEditing ? (
          <form
            className="flex-1 flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (editingTitle.trim()) {
                onRenameConversation(conv.id, editingTitle.trim());
              }
              setEditingConvId(null);
            }}
          >
            <input
              type="text"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              autoFocus
              onBlur={() => setEditingConvId(null)}
              className="w-full rounded border border-border-strong bg-surface px-1.5 py-0.5 text-xs text-fg focus:outline-none"
            />
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onSelectConversation(conv);
                onChangeView('chat');
                onCloseMobile();
              }}
              className="flex-1 truncate text-start py-0.5"
              dir="auto"
            >
              {conv.title}
            </button>
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenuConvId(openMenuConvId === conv.id ? null : conv.id);
                }}
                className={cn(
                  'rounded p-1 text-fg-muted hover:text-fg hover:bg-surface transition-opacity',
                  openMenuConvId === conv.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                )}
                aria-label="Conversation options"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>

              {openMenuConvId === conv.id && (
                <div
                  onMouseLeave={() => setOpenMenuConvId(null)}
                  className="absolute end-0 top-6 z-30 w-40 rounded-lg border border-border-strong bg-surface p-1 shadow-panel"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditingConvId(conv.id);
                      setEditingTitle(conv.title);
                      setOpenMenuConvId(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-fg-secondary hover:bg-elevated hover:text-fg"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{t.chat.rename}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePinConversation(conv);
                      setOpenMenuConvId(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-fg-secondary hover:bg-elevated hover:text-fg"
                  >
                    <Pin className="h-3 w-3" />
                    <span>{conv.pinned ? t.chat.unpin : t.chat.pin}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleArchiveConversation(conv);
                      setOpenMenuConvId(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-fg-secondary hover:bg-elevated hover:text-fg"
                  >
                    <Archive className="h-3 w-3" />
                    <span>{conv.archived ? t.chat.unarchive : t.chat.archive}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteConversation(conv);
                      setOpenMenuConvId(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-fg hover:bg-elevated"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t.chat.delete}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar border-e border-border select-none">
      {/* Top Brand & Collapse Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <AuroraMark size={28} />
          {!collapsed && (
            <span className="text-sm font-semibold tracking-tight truncate text-fg">
              {t.app.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-fg-muted hover:bg-elevated hover:text-fg transition-colors"
            title={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-fg-muted hover:bg-elevated hover:text-fg"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Collapsed Rail Mode */}
      {collapsed ? (
        <div className="flex-1 flex flex-col items-center py-3 gap-2">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onChangeView('chat');
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg hover:opacity-90 transition-opacity"
            title={t.nav.newChat}
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>

          <div className="w-6 border-t border-border my-1" />

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                title={item.label}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                  active
                    ? 'bg-elevated text-fg border border-border-strong'
                    : 'text-fg-muted hover:text-fg hover:bg-elevated',
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </button>
            );
          })}
        </div>
      ) : (
        <>
          {/* Workspace Switcher & New Chat */}
          <div className="p-3 space-y-2 border-b border-border">
            <div className="relative">
              <button
                type="button"
                onClick={() => setWsMenuOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-2 text-xs font-medium text-fg hover:border-border-strong transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-fg shrink-0" />
                  <span className="truncate">
                    {activeWorkspace?.name ?? t.workspaces.personalDefault}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-fg-muted shrink-0" />
              </button>

              {wsMenuOpen && (
                <div
                  onMouseLeave={() => setWsMenuOpen(false)}
                  className="absolute inset-x-0 top-10 z-30 rounded-xl border border-border-strong bg-surface p-1.5 shadow-panel space-y-0.5"
                >
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-fg-muted">
                    {t.nav.workspaces}
                  </div>
                  {workspaces.map((ws) => (
                    <div key={ws.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectWorkspace(ws);
                          setWsMenuOpen(false);
                        }}
                        className="flex flex-1 items-center justify-between rounded-md px-2 py-1.5 text-xs text-fg hover:bg-elevated min-w-0"
                      >
                        <span className="truncate">{ws.name}</span>
                        {activeWorkspace?.id === ws.id && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWsMenuOpen(false);
                          onOpenEditWorkspace(ws);
                        }}
                        className="rounded-md p-1.5 text-fg-muted hover:bg-elevated hover:text-fg"
                        title={t.workspaces.editTitle}
                      >
                        <Settings2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <div className="border-t border-border pt-1 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setWsMenuOpen(false);
                        onOpenCreateWorkspace();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-fg hover:bg-elevated"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>{t.workspaces.createTitle}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onChangeView('chat');
                  onCloseMobile();
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-fg hover:opacity-90 transition-opacity"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{t.nav.newChat}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title={`${t.nav.commandPalette} (⌘K)`}
                className="rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px] font-mono text-fg-secondary hover:text-fg hover:border-border-strong transition-colors"
              >
                ⌘K
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-fg-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.nav.searchPlaceholder}
                className="w-full rounded-lg border border-border bg-surface ps-8 pe-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
              />
            </div>
          </div>

          {/* Primary Navigation Modules */}
          <nav className="px-2.5 py-2 space-y-0.5 border-b border-border">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChangeView(item.id);
                    onCloseMobile();
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors',
                    isActive
                      ? 'bg-elevated text-fg font-medium border border-border'
                      : 'text-fg-secondary hover:bg-subtle/60 hover:text-fg border border-transparent',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full border border-border bg-surface px-1.5 py-0.2 text-[10px] font-mono text-fg-secondary">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Scrollable Conversations & Quick Agents */}
          <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
            {agents.filter((a) => a.status === 'active').length > 0 && (
              <div>
                <div className="px-2 mb-1 text-[10px] font-medium uppercase tracking-wider text-fg-muted">
                  {t.nav.agents}
                </div>
                <div className="space-y-0.5">
                  {agents
                    .filter((a) => a.status === 'active')
                    .slice(0, 4)
                    .map((agent) => (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => {
                          onStartAgentChat(agent);
                          onCloseMobile();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-fg-secondary hover:bg-subtle/60 hover:text-fg transition-colors"
                      >
                        <Bot className="h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={1.75} />
                        <span className="truncate">{agent.name}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {pinnedList.length > 0 && (
              <div>
                <div className="px-2 mb-1 text-[10px] font-medium uppercase tracking-wider text-fg-muted">
                  {t.nav.pinned}
                </div>
                <div className="space-y-0.5">{pinnedList.map(renderConvItem)}</div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between px-2 mb-1">
                <span className="text-[10px] font-medium uppercase tracking-wider text-fg-muted">
                  {t.nav.recent}
                </span>
                <button
                  type="button"
                  onClick={onToggleShowArchived}
                  className="text-[10px] text-fg-muted hover:text-fg transition-colors"
                >
                  {showArchived ? t.nav.recent : t.nav.archived}
                </button>
              </div>
              <div className="space-y-0.5">
                {(showArchived ? archivedList : regularList).map(renderConvItem)}
                {(showArchived ? archivedList : regularList).length === 0 && (
                  <p className="px-2 py-3 text-[11px] text-fg-muted">
                    {searchQuery ? 'No matching conversations' : 'No conversations yet'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* User Profile Footer */}
      <div className="border-t border-border p-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong bg-elevated text-[11px] font-semibold uppercase text-fg">
            {(profile.username || profile.email || 'U').slice(0, 2)}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-fg">
                {profile.full_name || profile.username || 'User'}
              </div>
              <div className="truncate text-[10px] text-fg-muted" dir="ltr">
                {profile.email || `@${profile.username}`}
              </div>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={onSignOut}
            title={t.nav.signOut}
            aria-label={t.nav.signOut}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-elevated hover:text-fg transition-colors shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden lg:block h-screen shrink-0 transition-[width] duration-200 ease-out',
          collapsed ? 'w-[60px]' : 'w-[276px]',
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[284px] max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

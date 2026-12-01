'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Sparkles, PenSquare, Search, MessagesSquare, Bot, Plug2, Gauge, Settings,
  ChevronsLeft, ChevronsRight, Pin, Archive, Trash2, LogOut, X
} from 'lucide-react';
import { useWorkspace } from '@/components/workspace-context';
import { WorkspaceSwitcher } from '@/components/workspace-switcher';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';
import { createClient } from '@/lib/supabase/client';

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userEmail
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userEmail: string;
}) {
  const { messages } = useLocale();
  const { conversations, refreshConversations } = useWorkspace();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    onCloseMobile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, query]);

  const pinned = filtered.filter((c) => c.pinned);
  const recent = filtered.filter((c) => !c.pinned);

  const navItems = [
    { href: '/chat', label: messages.nav.chat, icon: MessagesSquare },
    { href: '/agents', label: messages.nav.agents, icon: Bot },
    { href: '/providers', label: messages.nav.providers, icon: Plug2 },
    { href: '/usage', label: messages.nav.usage, icon: Gauge },
    { href: '/settings', label: messages.nav.settings, icon: Settings }
  ];

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function togglePin(id: string, pinnedNow: boolean) {
    await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pinned: !pinnedNow })
    });
    refreshConversations();
  }

  async function archiveConversation(id: string) {
    await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived: true })
    });
    if (pathname === `/chat/${id}`) router.push('/chat');
    refreshConversations();
    toast('Conversation archived', 'success');
  }

  async function deleteConversation(id: string) {
    if (!window.confirm('Delete this conversation permanently?')) return;
    await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (pathname === `/chat/${id}`) router.push('/chat');
    refreshConversations();
    toast('Conversation deleted', 'success');
  }

  async function renameConversation(id: string) {
    const trimmed = renameValue.trim();
    if (trimmed) {
      await fetch(`/api/conversations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed })
      });
      refreshConversations();
    }
    setRenamingId(null);
  }

  const renderConversation = (c: (typeof conversations)[number]) => {
    const active = pathname === `/chat/${c.id}`;
    return (
      <div key={c.id} className={`group relative flex items-center rounded-lg transition-colors ${active ? 'nav-item-active' : 'hover:bg-ink-surface'}`}>
        {active && <span aria-hidden className="absolute start-0 top-1/2 -translate-y-1/2 h-5 w-[2.5px] rounded-full bg-gold" />}
        {renamingId === c.id ? (
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => renameConversation(c.id)}
            onKeyDown={(e) => { if (e.key === 'Enter') renameConversation(c.id); if (e.key === 'Escape') setRenamingId(null); }}
            className="flex-1 min-w-0 mx-2 my-1 bg-transparent text-sm outline-none border border-ink-border rounded-md px-2 py-1"
          />
        ) : (
          <Link href={`/chat/${c.id}`} className="flex-1 min-w-0 px-2.5 py-2 text-[13px] leading-snug truncate text-ink-text/90" title={c.title}>
            {c.pinned && <Pin className="inline h-3 w-3 me-1.5 -mt-0.5 text-ink-muted" strokeWidth={2} />}
            {c.title}
          </Link>
        )}
        <div className="absolute end-1 hidden group-hover:flex items-center gap-0.5 rounded-md bg-ink-elevated/95 border border-ink-border p-0.5">
          <button aria-label={c.pinned ? 'Unpin' : 'Pin'} title={c.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(c.id, c.pinned)} className="p-1 rounded hover:bg-ink-surface text-ink-muted hover:text-ink-text">
            <Pin className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button aria-label="Rename" title="Rename" onClick={() => { setRenamingId(c.id); setRenameValue(c.title); }} className="p-1 rounded hover:bg-ink-surface text-ink-muted hover:text-ink-text">
            <PenSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button aria-label="Archive" title="Archive" onClick={() => archiveConversation(c.id)} className="p-1 rounded hover:bg-ink-surface text-ink-muted hover:text-ink-text">
            <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button aria-label="Delete" title="Delete" onClick={() => deleteConversation(c.id)} className="p-1 rounded hover:bg-ink-surface text-ink-muted hover:text-ink-danger">
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onCloseMobile} aria-hidden />}

      <aside
        className={[
          'fixed lg:sticky top-0 z-50 lg:z-auto h-dvh flex flex-col bg-ink-sidebar border-e border-ink-border transition-all duration-200 ease-out',
          collapsed ? 'lg:w-[68px]' : 'lg:w-[272px]',
          mobileOpen ? 'start-0 w-[280px] shadow-panel' : '-start-[300px] lg:start-0 w-[280px]',
        ].join(' ')}
        aria-label="Sidebar"
      >
        {/* Brand row */}
        <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
          <Link href="/chat" className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="brand-tile h-8 w-8 rounded-[10px] flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            </div>
            {!collapsed && (
              <span className="truncate leading-none">
                <span className="font-display font-semibold text-[17px] tracking-tight block">Aurora</span>
                <span className="text-[8.5px] font-semibold uppercase tracking-[0.28em] text-ink-muted">Workspace</span>
              </span>
            )}
          </Link>
          <button
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden p-2 rounded-lg text-ink-muted hover:text-ink-text"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? messages.sidebar.expand : messages.sidebar.collapse}
            title={collapsed ? messages.sidebar.expand : messages.sidebar.collapse}
            className="hidden lg:flex p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-surface transition-colors"
          >
            {collapsed ? <ChevronsRight className="h-4.5 w-4.5 rtl:rotate-180" strokeWidth={1.75} /> : <ChevronsLeft className="h-4.5 w-4.5 rtl:rotate-180" strokeWidth={1.75} />}
          </button>
        </div>

        {/* New chat + search */}
        <div className="px-2 space-y-2 pb-2">
          <Link
            href="/chat"
            title={collapsed ? messages.sidebar.newChat : undefined}
            className={`flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-semibold py-2 shadow-[0_1px_2px_rgb(0_0_0/0.25),inset_0_1px_0_rgb(255_255_255/0.25)] transition-all hover:brightness-110 ${collapsed ? 'lg:justify-center lg:px-0 px-3' : 'px-3'}`}
          >
            <PenSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            {!collapsed && <span>{messages.sidebar.newChat}</span>}
          </Link>
          {!collapsed && (
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted pointer-events-none" strokeWidth={1.75} />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={messages.sidebar.search}
                aria-label={messages.sidebar.search}
                className="w-full rounded-xl border border-ink-border bg-ink-surface ps-9 pe-12 py-2 text-[13px] outline-none focus:border-[rgb(var(--gold)/0.5)] placeholder:text-ink-muted"
              />
              <kbd className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[10px] text-ink-gold/90 border border-[rgb(var(--gold)/0.3)] rounded px-1.5 py-0.5 font-mono">⌘K</kbd>
            </div>
          )}
        </div>

        <WorkspaceSwitcher collapsed={collapsed} />

        {/* Primary nav */}
        <nav className="px-2 pt-2 space-y-0.5" aria-label="Primary">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                className={`relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition-colors ${active ? 'nav-item-active' : 'text-ink-secondary hover:text-ink-text hover:bg-ink-surface'} ${collapsed ? 'justify-center' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {active && <span aria-hidden className="absolute start-0 top-1/2 -translate-y-1/2 h-5 w-[2.5px] rounded-full bg-gold" />}
                <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.5} />
                {!collapsed && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Conversations */}
        {!collapsed && (
          <div className="flex-1 min-h-0 flex flex-col mt-3 border-t border-ink-border pt-2">
            <div className="px-4 pb-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-muted">{messages.sidebar.recents}</div>
            <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
              {pinned.length > 0 && (
                <>
                  <div className="px-2 pt-1.5 pb-1 text-[10px] uppercase tracking-wider text-ink-muted flex items-center gap-1.5"><Pin className="h-3 w-3" />{messages.sidebar.pinned}</div>
                  {pinned.map(renderConversation)}
                </>
              )}
              {recent.map(renderConversation)}
              {filtered.length === 0 && (
                <p className="px-3 py-6 text-xs text-ink-muted text-center">{query ? 'No matches' : 'No conversations yet'}</p>
              )}
            </div>
          </div>
        )}
        {collapsed && <div className="flex-1" />}

        {/* Footer */}
        <div className="border-t border-ink-border p-2">
          <div className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${collapsed ? 'justify-center' : ''}`}>
            <div className="h-7 w-7 rounded-full p-[1.5px] shrink-0" style={{ background: 'linear-gradient(140deg, rgb(var(--gold) / 0.9), rgb(var(--gold) / 0.25))' }}>
              <div className="h-full w-full rounded-full bg-ink-sidebar flex items-center justify-center text-[11px] font-semibold font-display text-ink-gold-strong">
                {userEmail.slice(0, 1).toUpperCase()}
              </div>
            </div>
            {!collapsed && <div className="flex-1 min-w-0 text-[12px] text-ink-secondary truncate" title={userEmail}>{userEmail}</div>}
            {!collapsed && (
              <button onClick={signOut} title={messages.sidebar.signOut} aria-label={messages.sidebar.signOut} className="p-1.5 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-surface transition-colors">
                <LogOut className="h-4 w-4 rtl:rotate-180" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, FolderPlus, Loader2, Plus, Pencil, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/components/workspace-context';
import { useToast } from '@/components/toast';
import { useLocale } from '@/components/locale-provider';

export function WorkspaceSwitcher({ collapsed }: { collapsed: boolean }) {
  const { workspaces, currentWorkspace, setCurrentWorkspaceId, refreshWorkspaces } = useWorkspace();
  const { messages } = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function createWorkspace() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    const res = await fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed })
    });
    setBusy(false);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast(err.error ?? 'Failed to create workspace', 'error');
      return;
    }
    const { workspace } = await res.json();
    await refreshWorkspaces();
    setCurrentWorkspaceId(workspace.id);
    setCreating(false);
    setName('');
    toast(`Workspace "${workspace.name}" created`, 'success');
  }

  async function renameWorkspace(id: string) {
    const trimmed = renameValue.trim();
    if (!trimmed) return setRenamingId(null);
    const res = await fetch(`/api/workspaces/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed })
    });
    if (res.ok) {
      await refreshWorkspaces();
      toast('Workspace renamed', 'success');
    } else {
      toast('Rename failed', 'error');
    }
    setRenamingId(null);
  }

  async function deleteWorkspace(id: string, wsName: string) {
    if (!window.confirm(`Delete workspace "${wsName}" and ALL its conversations? This cannot be undone.`)) return;
    const res = await fetch(`/api/workspaces/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshWorkspaces();
      toast('Workspace deleted', 'success');
    } else {
      const err = await res.json().catch(() => ({}));
      toast(err.error ?? 'Delete failed', 'error');
    }
  }

  return (
    <div ref={rootRef} className="relative px-2">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={collapsed ? currentWorkspace?.name ?? 'Workspace' : undefined}
        className={`w-full flex items-center gap-2.5 rounded-xl border border-ink-border bg-ink-surface hover:bg-ink-elevated transition-colors px-2.5 py-2 ${collapsed ? 'justify-center' : ''}`}
      >
        <span className="h-6 w-6 rounded-md flex items-center justify-center text-[10px] font-semibold text-black/80 shrink-0"
          style={{ background: currentWorkspace?.color ?? '#8B8B93' }}>
          {(currentWorkspace?.name ?? 'A').slice(0, 1).toUpperCase()}
        </span>
        {!collapsed && (
          <>
            <span className="flex-1 min-w-0 text-start text-sm font-medium truncate">{currentWorkspace?.name ?? 'Workspace'}</span>
            <ChevronDown className={`h-4 w-4 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} />
          </>
        )}
      </button>

      {open && (
        <div role="listbox" className="absolute z-50 mt-2 start-2 end-2 min-w-64 rounded-xl border border-ink-border bg-ink-elevated shadow-pop p-1.5 animate-fade-up">
          <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{messages.sidebar.workspaces}</div>
          {workspaces.map((ws) => (
            <div key={ws.id} className="group flex items-center gap-2 rounded-lg hover:bg-ink-surface px-2 py-1.5">
              {renamingId === ws.id ? (
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => renameWorkspace(ws.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') renameWorkspace(ws.id);
                    if (e.key === 'Escape') setRenamingId(null);
                  }}
                  className="flex-1 min-w-0 bg-transparent text-sm outline-none border border-ink-border rounded-md px-2 py-1"
                />
              ) : (
                <button className="flex flex-1 min-w-0 items-center gap-2 text-start" onClick={() => { setCurrentWorkspaceId(ws.id); setOpen(false); }}>
                  <span className="h-5 w-5 rounded flex items-center justify-center text-[9px] font-semibold text-black/80 shrink-0" style={{ background: ws.color }}>
                    {ws.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex-1 min-w-0 text-sm truncate">{ws.name}</span>
                  {ws.id === currentWorkspace?.id && <Check className="h-4 w-4 text-ink-text shrink-0" strokeWidth={1.75} />}
                </button>
              )}
              <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                <button aria-label="Rename workspace" onClick={() => { setRenamingId(ws.id); setRenameValue(ws.name); }} className="p-1 text-ink-muted hover:text-ink-text transition-colors">
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
                {ws.role === 'owner' && workspaces.length > 1 && (
                  <button aria-label="Delete workspace" onClick={() => deleteWorkspace(ws.id, ws.name)} className="p-1 text-ink-muted hover:text-ink-danger transition-colors">
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>
          ))}

          <div className="my-1.5 border-t border-ink-border" />
          {creating ? (
            <div className="flex items-center gap-2 px-2 py-1.5">
              <FolderPlus className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.75} />
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') createWorkspace(); if (e.key === 'Escape') setCreating(false); }}
                placeholder="Workspace name…"
                className="flex-1 min-w-0 bg-transparent outline-none text-sm border border-ink-border rounded-md px-2 py-1 placeholder:text-ink-muted"
              />
              <button onClick={createWorkspace} disabled={busy} aria-label="Create workspace" className="p-1 text-ink-text disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2} />}
              </button>
            </div>
          ) : (
            <button onClick={() => setCreating(true)} className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm text-ink-secondary hover:text-ink-text hover:bg-ink-surface transition-colors">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              {messages.sidebar.newWorkspace}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

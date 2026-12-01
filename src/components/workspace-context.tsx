'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ConversationRow, WorkspaceRow } from '@/lib/types';

export interface WorkspaceWithRole extends WorkspaceRow {
  role?: 'owner' | 'admin' | 'member';
}

interface WorkspaceContextValue {
  workspaces: WorkspaceWithRole[];
  currentWorkspace: WorkspaceWithRole | null;
  setCurrentWorkspaceId: (id: string) => void;
  conversations: ConversationRow[];
  refreshWorkspaces: () => Promise<void>;
  refreshConversations: () => Promise<void>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceWithRole[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceIdState] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshWorkspaces = useCallback(async () => {
    const res = await fetch('/api/workspaces');
    if (!res.ok) return;
    const { workspaces: rows } = await res.json();
    setWorkspaces(rows);
    setCurrentWorkspaceIdState((prev) => {
      if (prev && rows.some((w: WorkspaceWithRole) => w.id === prev)) return prev;
      const stored = typeof window !== 'undefined' ? window.localStorage.getItem('aurora:workspace') : null;
      if (stored && rows.some((w: WorkspaceWithRole) => w.id === stored)) return stored;
      return rows[0]?.id ?? null;
    });
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!currentWorkspaceId) {
      setConversations([]);
      return;
    }
    const res = await fetch(`/api/conversations?workspace_id=${currentWorkspaceId}`);
    if (!res.ok) return;
    const { conversations: rows } = await res.json();
    setConversations(rows);
  }, [currentWorkspaceId]);

  useEffect(() => {
    (async () => {
      await refreshWorkspaces();
      setLoading(false);
    })();
  }, [refreshWorkspaces]);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const setCurrentWorkspaceId = useCallback((id: string) => {
    setCurrentWorkspaceIdState(id);
    try {
      window.localStorage.setItem('aurora:workspace', id);
    } catch {
      /* ignore */
    }
  }, []);

  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId) ?? null;

  const value = useMemo(
    () => ({
      workspaces,
      currentWorkspace,
      setCurrentWorkspaceId,
      conversations,
      refreshWorkspaces,
      refreshConversations,
      loading
    }),
    [workspaces, currentWorkspace, setCurrentWorkspaceId, conversations, refreshWorkspaces, refreshConversations, loading]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

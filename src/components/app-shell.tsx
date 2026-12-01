'use client';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { WorkspaceProvider, useWorkspace } from '@/components/workspace-context';
import { ToastProvider } from '@/components/toast';

function ShellInner({ children, userEmail }: { children: React.ReactNode; userEmail: string }) {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('aurora:sidebar') === '1';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { currentWorkspace } = useWorkspace();

  const toggleCollapse = () => {
    setCollapsed((v) => {
      try {
        window.localStorage.setItem('aurora:sidebar', v ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-ink-bg">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        userEmail={userEmail}
      />
      <div className="flex-1 min-w-0 flex flex-col h-dvh">
        {/* Top strip (mobile menu + workspace context on small screens) */}
        <div className="lg:hidden flex items-center gap-2 h-12 px-3 border-b border-[rgb(var(--gold)/0.15)] bg-ink-sidebar shrink-0">
          <button onClick={() => setMobileOpen(true)} aria-label="Open sidebar" className="p-2 rounded-lg text-ink-secondary hover:text-ink-text">
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <span className="font-display text-[15px] tracking-tight truncate">{currentWorkspace?.name ?? 'Aurora Workspace'}</span>
        </div>
        <main className="flex-1 min-h-0 relative">{children}</main>
      </div>
    </div>
  );
}

export function AppShell({ children, userEmail }: { children: React.ReactNode; userEmail: string }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>
        <ShellInner userEmail={userEmail}>{children}</ShellInner>
      </WorkspaceProvider>
    </ToastProvider>
  );
}

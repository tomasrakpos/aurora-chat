'use client';

import React from 'react';
import { Activity, CheckCircle2 } from 'lucide-react';

export interface LiveTaskStatus {
  stage: string;
  label: string;
  progress: number;
}

export function TaskStatusBanner({ status }: { status: LiveTaskStatus | null }) {
  if (!status) return null;

  const isDone = status.progress >= 100 || status.stage === 'ready';

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-3xl px-4 mb-2"
    >
      <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isDone ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-fg" strokeWidth={1.75} />
            ) : (
              <Activity className="h-3.5 w-3.5 shrink-0 text-fg animate-pulse-subtle" strokeWidth={1.75} />
            )}
            <span className="truncate text-xs font-medium text-fg" dir="auto">
              {status.label}
            </span>
          </div>
          <span className="text-[11px] font-mono text-fg-muted shrink-0" dir="ltr">
            {Math.min(100, Math.max(0, status.progress))}%
          </span>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full bg-fg transition-all duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(5, status.progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

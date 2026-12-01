'use client';
import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Unhandled UI error:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-ink-bg text-ink-text px-6 text-center">
      <div className="h-12 w-12 rounded-2xl border border-ink-border bg-ink-surface flex items-center justify-center">
        <AlertTriangle className="h-6 w-6 text-amber-300" strokeWidth={1.5} />
      </div>
      <h1 className="text-lg font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-sm text-ink-secondary max-w-md">An unexpected error occurred. It has been logged; you can retry safely.</p>
      <button onClick={reset} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-5 py-2.5 hover:opacity-90 transition-opacity">
        <RotateCcw className="h-4 w-4" strokeWidth={1.75} /> Try again
      </button>
    </div>
  );
}

'use client';
import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Unhandled UI error:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-ink-bg text-ink-text px-6 text-center">
      <div className="h-12 w-12 rounded-2xl border border-[rgb(var(--gold)/0.35)] bg-[rgb(var(--gold)/0.07)] flex items-center justify-center">
        <AlertTriangle className="h-6 w-6 text-ink-gold" strokeWidth={1.5} />
      </div>
      <h1 className="font-display text-2xl font-medium tracking-tight">Something went amiss</h1>
      <p className="text-sm text-ink-secondary max-w-md">An unexpected error occurred. It has been logged; you can retry safely.</p>
      <button onClick={reset} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-semibold px-5 py-2.5 hover:brightness-110 transition-all">
        <RotateCcw className="h-4 w-4" strokeWidth={1.75} /> Try again
      </button>
    </div>
  );
}

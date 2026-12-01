'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface Toast { id: number; kind: ToastKind; text: string }

const ToastContext = createContext<{ toast: (text: string, kind?: ToastKind) => void } | null>(null);

let counter = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = counter++;
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 end-5 z-[100] flex flex-col gap-2 w-[min(92vw,380px)]">
        {toasts.map((t) => {
          const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
          return (
            <div
              key={t.id}
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-ink-border bg-ink-elevated px-3.5 py-3 shadow-pop text-sm animate-fade-up"
            >
              <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${t.kind === 'error' ? 'text-ink-danger' : t.kind === 'success' ? 'text-ink-success' : 'text-ink-secondary'}`} strokeWidth={1.75} />
              <span className="leading-snug flex-1">{t.text}</span>
              <button onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} aria-label="Dismiss" className="text-ink-muted hover:text-ink-text transition-colors">
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx.toast;
}

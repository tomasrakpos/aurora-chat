'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Cpu, Loader2, Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from '@/components/locale-provider';

export interface ProviderChoice {
  id: string;
  name: string;
  type: string;
  status: 'unknown' | 'operational' | 'error' | 'testing';
  default_model: string | null;
  models: Array<{ id: string; model_id: string; name: string | null; is_custom: boolean; is_free?: boolean }>;
}

export interface ModelSelection {
  providerId: string;
  model: string;
}

export function ModelSelector({
  providers,
  selection,
  onChange,
  disabled
}: {
  providers: ProviderChoice[];
  selection: ModelSelection | null;
  onChange: (sel: ModelSelection) => void;
  disabled?: boolean;
}) {
  const { messages } = useLocale();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(providers.length === 0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLoading(false), [providers]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selectedProvider = providers.find((p) => p.id === selection?.providerId);
  const label = selection?.model ?? messages.chat.chooseModel;

  const statusDot = (s: ProviderChoice['status']) =>
    s === 'operational' ? 'bg-emerald-400' : s === 'error' ? 'bg-red-400' : s === 'testing' ? 'bg-amber-300 animate-pulse2' : 'bg-amber-200/70';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-xs text-ink-secondary hover:text-ink-text hover:bg-ink-elevated transition-colors disabled:opacity-50 max-w-56"
        title={selectedProvider ? `${selectedProvider.name} · ${label}` : 'Choose model'}
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5 shrink-0 text-ink-gold" strokeWidth={1.75} />}
        <span className="truncate font-mono">{label}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-ink-muted transition-transform shrink-0 ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} />
      </button>

      {open && (
        <div role="listbox" className="absolute z-50 bottom-full mb-2 start-0 w-80 max-h-96 overflow-y-auto rounded-xl border border-[rgb(var(--gold)/0.22)] bg-ink-elevated shadow-pop p-1.5 animate-fade-up">
          <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted flex items-center justify-between">
            <span>{messages.chat.model}</span>
            <Link href="/providers" className="flex items-center gap-1 text-[10px] normal-case tracking-normal text-ink-gold-strong hover:text-ink-gold transition-colors">
              Manage <Plus className="h-3 w-3" />
            </Link>
          </div>
          {providers.length === 0 && (
            <div className="px-3 py-6 text-center">
              <p className="text-sm text-ink-secondary">{messages.chat.noProviders}</p>
              <Link href="/providers" className="inline-block mt-3 text-xs rounded-lg bg-ink-accent text-ink-accent-fg px-3 py-2 font-medium">
                {messages.chat.noProvidersCta}
              </Link>
            </div>
          )}
          {providers.map((p) => (
            <div key={p.id} className="mb-1 last:mb-0">
              <div className="flex items-center gap-2 px-2 pt-2 pb-1">
                <span className={`h-1.5 w-1.5 rounded-full ${statusDot(p.status)}`} />
                <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wide truncate">{p.name}</span>
              </div>
              {p.models.length === 0 && (
                <div className="px-3 pb-2 text-[11px] text-ink-muted">No enabled models — open Providers, expand the provider and enable a free model (paid ones start disabled).</div>
              )}
              {p.models.map((m) => {
                const selected = selection?.providerId === p.id && selection?.model === m.model_id;
                return (
                  <button
                    key={m.id}
                    role="option"
                    aria-selected={selected}
                    onClick={() => { onChange({ providerId: p.id, model: m.model_id }); setOpen(false); }}
                    className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${selected ? 'bg-ink-surface text-ink-text' : 'text-ink-secondary hover:text-ink-text hover:bg-ink-surface'}`}
                  >
                    <span className="flex-1 min-w-0 text-start font-mono text-[12.5px] truncate">{m.model_id}</span>
                    {m.is_free && <span className="shrink-0 text-[8px] font-semibold uppercase tracking-wide text-emerald-300 border border-emerald-400/25 bg-emerald-400/10 rounded px-1 py-0.5">free</span>}
                    {m.is_custom && <span className="shrink-0 text-[9px] uppercase tracking-wide text-ink-muted border border-ink-border rounded px-1 py-0.5">custom</span>}
                    {selected && <Check className="h-4 w-4 shrink-0 text-ink-gold" strokeWidth={2} />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

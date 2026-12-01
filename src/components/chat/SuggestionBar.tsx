'use client';

import React from 'react';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { SuggestionRecord } from '@/types/domain';

export function SuggestionBar({
  suggestions,
  onTrigger,
  onDismiss,
}: {
  suggestions: SuggestionRecord[];
  onTrigger: (suggestion: SuggestionRecord) => void;
  onDismiss: (suggestionId: string) => void;
}) {
  const { t } = useI18n();
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-1 pb-2">
      <div className="flex items-center gap-1.5 mb-1.5 text-[10px] font-medium uppercase tracking-wider text-fg-muted">
        <Sparkles className="h-3 w-3" strokeWidth={1.75} />
        <span>{t.chat.suggestedActions}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((item) => (
          <div
            key={item.id}
            className="group inline-flex items-center rounded-lg border border-border bg-surface hover:border-border-strong hover:bg-elevated transition-colors"
          >
            <button
              type="button"
              onClick={() => onTrigger(item)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-secondary group-hover:text-fg transition-colors"
              dir="auto"
            >
              <span>{item.text}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0 text-fg-muted group-hover:text-fg" />
            </button>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Dismiss suggestion"
              className="pe-2 ps-0.5 py-1.5 text-fg-muted hover:text-fg transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { AuroraMark } from '@/components/brand/AuroraMark';
import { MarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { useI18n } from '@/i18n';
import { detectTextDirection, formatBytes, formatTimestamp } from '@/lib/utils';
import type { MessageRecord } from '@/types/domain';

export function MessageItem({
  message,
  isStreaming,
  onEditResubmit,
  onRegenerate,
  onRetry,
}: {
  message: MessageRecord;
  isStreaming?: boolean;
  onEditResubmit: (messageId: string, newContent: string) => void;
  onRegenerate: (assistantMessageId: string) => void;
  onRetry: (failedMessage: MessageRecord) => void;
}) {
  const { t, locale } = useI18n();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (message.role === 'user') {
    const dir = detectTextDirection(message.content);
    const attachments = message.metadata?.attachments ?? [];

    return (
      <div className="group flex flex-col items-end gap-1.5 py-3">
        {attachments.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5 max-w-[85%]">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] text-fg-secondary"
              >
                <FileText className="h-3 w-3 shrink-0" />
                <span className="truncate max-w-[160px]">{att.name}</span>
                <span className="text-fg-muted">({formatBytes(att.size_bytes, locale)})</span>
              </span>
            ))}
          </div>
        )}

        {editing ? (
          <div className="w-full max-w-2xl rounded-xl border border-border-strong bg-surface p-3 space-y-2.5">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              dir="auto"
              className="w-full rounded-lg border border-border bg-elevated p-2.5 text-sm text-fg focus:outline-none resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.content);
                }}
                className="rounded-lg border border-border px-3 py-1 text-xs text-fg-secondary hover:text-fg"
              >
                {t.chat.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (draft.trim()) {
                    onEditResubmit(message.id, draft.trim());
                    setEditing(false);
                  }
                }}
                className="rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-fg"
              >
                {t.chat.saveAndSubmit}
              </button>
            </div>
          </div>
        ) : (
          <div
            dir={dir}
            className="max-w-[85%] sm:max-w-[76%] rounded-2xl border border-border bg-elevated px-4 py-2.5 text-sm leading-relaxed text-fg whitespace-pre-wrap"
          >
            {message.content}
          </div>
        )}

        {!editing && (
          <div className="flex items-center gap-2 text-[11px] text-fg-muted opacity-0 group-hover:opacity-100 transition-opacity">
            <span>{formatTimestamp(message.created_at, locale)}</span>
            {message.edited_at && <span>· edited</span>}
            <button
              type="button"
              onClick={handleCopy}
              title={t.chat.copy}
              className="rounded p-1 hover:bg-elevated hover:text-fg"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(message.content);
                setEditing(true);
              }}
              title={t.chat.edit}
              className="rounded p-1 hover:bg-elevated hover:text-fg"
            >
              <Pencil className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Assistant Message
  const isError = message.status === 'error';
  const totalTok =
    typeof message.prompt_tokens === 'number' || typeof message.completion_tokens === 'number'
      ? (message.prompt_tokens ?? 0) + (message.completion_tokens ?? 0)
      : null;

  return (
    <div className="group flex items-start gap-3.5 py-4 border-b border-border/50 last:border-b-0">
      <AuroraMark size={28} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-fg">{t.app.name}</span>
          {message.model && (
            <span
              dir="ltr"
              className="rounded border border-border bg-surface px-1.5 py-0.2 font-mono text-[10px] text-fg-muted"
            >
              {message.model}
            </span>
          )}
          <span className="text-[11px] text-fg-muted">
            {formatTimestamp(message.created_at, locale)}
          </span>
        </div>

        {isError ? (
          <div className="rounded-xl border border-border-strong bg-elevated p-3.5 text-xs text-fg space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                {message.metadata?.error || message.content || 'Request failed.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRetry(message)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.chat.retry}</span>
            </button>
          </div>
        ) : message.content ? (
          <MarkdownRenderer content={message.content} />
        ) : isStreaming ? (
          <div className="flex items-center gap-1.5 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-fg animate-pulse-subtle" />
            <span className="h-1.5 w-1.5 rounded-full bg-fg-muted animate-pulse-subtle" />
          </div>
        ) : null}

        {!isStreaming && !isError && (
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-fg-muted">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 hover:text-fg transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.chat.copied : t.chat.copy}</span>
            </button>
            <button
              type="button"
              onClick={() => onRegenerate(message.id)}
              className="inline-flex items-center gap-1 hover:text-fg transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.chat.regenerate}</span>
            </button>
            {totalTok !== null && (
              <span className="font-mono text-[10px]" dir="ltr">
                {totalTok} tok
              </span>
            )}
            {typeof message.duration_ms === 'number' && (
              <span className="font-mono text-[10px]" dir="ltr">
                {(message.duration_ms / 1000).toFixed(2)}s
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

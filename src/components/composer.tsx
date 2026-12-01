'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Paperclip, Square, X, FileText, Loader2, Image as ImageIcon } from 'lucide-react';
import { ModelSelector, type ProviderChoice, type ModelSelection } from '@/components/model-selector';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';

export interface PendingFile {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  has_text?: boolean;
}

const ACCEPT = '.txt,.md,.csv,.json,.log,.pdf,.docx,.png,.jpg,.jpeg,.webp,.gif';

export function Composer({
  providers,
  selection,
  onSelectionChange,
  onSend,
  onStop,
  streaming,
  workspaceId,
  conversationId,
  disabledReason
}: {
  providers: ProviderChoice[];
  selection: ModelSelection | null;
  onSelectionChange: (sel: ModelSelection) => void;
  onSend: (text: string, fileIds: string[]) => void;
  onStop: () => void;
  streaming: boolean;
  workspaceId: string | null;
  conversationId?: string;
  disabledReason?: string | null;
}) {
  const { messages } = useLocale();
  const toast = useToast();
  const [text, setText] = useState('');
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, []);

  useEffect(() => {
    resize();
  }, [text, resize]);

  const canSend = !streaming && !uploading && (text.trim().length > 0 || files.length > 0) && !!selection && !disabledReason;

  function submit() {
    if (!canSend) return;
    const content = text.trim();
    onSend(content, files.map((f) => f.id));
    setText('');
    setFiles([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;

    for (const file of picked.slice(0, 5)) {
      if (file.size > 25 * 1024 * 1024) {
        toast(`"${file.name}" exceeds the 25 MB limit`, 'error');
        continue;
      }
      setUploading(true);
      try {
        const form = new FormData();
        form.append('file', file);
        if (workspaceId) form.append('workspace_id', workspaceId);
        if (conversationId) form.append('conversation_id', conversationId);
        const res = await fetch('/api/files', { method: 'POST', body: form });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? 'Upload failed');
        setFiles((prev) => [...prev, data.file]);
        if (res.ok && data.file && !data.file.has_text && !file.type.startsWith('image/')) {
          toast(`"${data.file.name}" uploaded — no extractable text found`, 'info');
        }
      } catch (err) {
        toast((err as Error).message, 'error');
      } finally {
        setUploading(false);
      }
    }
  }

  async function removeFile(id: string) {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    await fetch(`/api/files/${id}`, { method: 'DELETE' }).catch(() => undefined);
  }

  return (
    <div className="w-full">
      {/* File chips */}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 px-1">
          {files.map((f) => {
            const isImage = f.mime_type.startsWith('image/');
            const Icon = isImage ? ImageIcon : FileText;
            return (
              <div key={f.id} className="flex items-center gap-2 rounded-lg border border-ink-border bg-ink-elevated pl-2 pr-1 py-1.5 text-xs max-w-60">
                <Icon className="h-4 w-4 text-ink-secondary shrink-0" strokeWidth={1.5} />
                <span className="truncate text-ink-text/90" title={f.name}>{f.name}</span>
                <button onClick={() => removeFile(f.id)} aria-label="Remove file" className="p-1 rounded hover:bg-ink-surface text-ink-muted hover:text-ink-text transition-colors">
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="composer-shell rounded-2xl border border-ink-border bg-ink-surface/95 backdrop-blur transition-all duration-200 shadow-[0_1px_2px_rgb(0_0_0/0.2)]">
        {disabledReason && (
          <div className="px-4 pt-3 text-[11px] text-ink-gold border-b border-ink-border pb-2">{disabledReason}</div>
        )}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          dir="auto"
          placeholder={messages.chat.placeholder}
          aria-label={messages.chat.placeholder}
          className="w-full resize-none bg-transparent outline-none px-4 pt-4 pb-2 text-[15px] leading-relaxed placeholder:text-ink-muted max-h-[220px]"
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label={messages.chat.attachFile}
            title={messages.chat.attachFile}
            className="p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-elevated transition-colors disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Paperclip className="h-4.5 w-4.5" strokeWidth={1.75} />}
          </button>
          <input ref={fileInputRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={onPickFiles} />

          <ModelSelector providers={providers} selection={selection} onChange={onSelectionChange} disabled={streaming} />

          <div className="flex-1" />

          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={messages.chat.stop}
              title={messages.chat.stop}
              className="h-9 w-9 rounded-full bg-ink-text text-ink-bg flex items-center justify-center transition-opacity hover:opacity-85"
            >
              <Square className="h-4 w-4 fill-current" strokeWidth={1.5} />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label={messages.chat.send}
              title={messages.chat.send}
              className="h-9 w-9 rounded-full bg-ink-accent text-ink-accent-fg flex items-center justify-center transition-all enabled:hover:brightness-110 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] disabled:opacity-25"
            >
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-ink-muted">
        Enter ↵ to send · Shift+Enter for a new line · Responses are generated by your configured providers
      </p>
    </div>
  );
}

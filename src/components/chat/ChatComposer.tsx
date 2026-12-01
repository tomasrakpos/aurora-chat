'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  FileText,
  Loader2,
  Paperclip,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { ModelSelector, isProviderOperationalForRouting } from '@/components/chat/ModelSelector';
import { useI18n } from '@/i18n';
import { formatBytes } from '@/lib/utils';
import type {
  AgentRecord,
  FileRecord,
  ModelRecord,
  ProviderRecord,
} from '@/types/domain';

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  isUploading,
  attachedFiles,
  onUploadFiles,
  onRemoveFile,
  providers,
  models,
  selectedProviderId,
  selectedModelId,
  onSelectModel,
  agents,
  selectedAgentId,
  onSelectAgent,
  temperature,
  onChangeTemperature,
  maxTokens,
  onChangeMaxTokens,
  onOpenProviders,
}: {
  value: string;
  onChange: (val: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  isUploading: boolean;
  attachedFiles: FileRecord[];
  onUploadFiles: (files: FileList) => void;
  onRemoveFile: (fileId: string) => void;
  providers: ProviderRecord[];
  models: ModelRecord[];
  selectedProviderId: string | null;
  selectedModelId: string | null;
  onSelectModel: (providerId: string, modelId: string) => void;
  agents: AgentRecord[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string | null) => void;
  temperature: number;
  onChangeTemperature: (v: number) => void;
  maxTokens: number;
  onChangeMaxTokens: (v: number) => void;
  onOpenProviders: () => void;
}) {
  const { t, locale } = useI18n();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [paramsOpen, setParamsOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const hasOperationalSelection = Boolean(
    selectedProviderId &&
      selectedModelId &&
      providers.some((p) => p.id === selectedProviderId && isProviderOperationalForRouting(p)),
  );

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && value.trim() && hasOperationalSelection) {
        onSend();
      }
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 pb-3 sm:pb-5 pt-1">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) {
            onUploadFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-2xl border bg-surface shadow-panel transition-colors ${
          dragActive ? 'border-fg bg-elevated' : 'border-border-strong'
        }`}
      >
        {/* Attached Files Tray */}
        {(attachedFiles.length > 0 || isUploading) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-3.5 py-2.5">
            {attachedFiles.map((file) => (
              <div
                key={file.id}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-elevated px-2.5 py-1 text-xs text-fg"
              >
                <FileText className="h-3.5 w-3.5 text-fg-secondary shrink-0" />
                <span className="truncate max-w-[150px]">{file.name}</span>
                <span className="text-[10px] text-fg-muted">
                  {formatBytes(file.size_bytes, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  className="text-fg-muted hover:text-fg"
                  aria-label="Remove attachment"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {isUploading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-fg-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{t.chat.uploadingFile}</span>
              </span>
            )}
          </div>
        )}

        {/* Multiline Input */}
        <div className="px-3.5 pt-3 pb-2">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            dir="auto"
            placeholder={
              hasOperationalSelection
                ? t.chat.composerPlaceholder
                : t.chat.composerDisabledNoModel
            }
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-fg placeholder:text-fg-muted focus:outline-none max-h-[200px]"
          />
        </div>

        {/* Bottom Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.txt,.md,.markdown,.docx,.csv,.json,.png,.jpg,.jpeg,.webp,.gif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onUploadFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              title={t.chat.attachFile}
              aria-label={t.chat.attachFile}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-elevated text-fg-secondary hover:text-fg hover:border-border-strong transition-colors"
            >
              <Paperclip className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <ModelSelector
              providers={providers}
              models={models}
              selectedProviderId={selectedProviderId}
              selectedModelId={selectedModelId}
              onSelect={onSelectModel}
              onOpenProviders={onOpenProviders}
            />

            {/* Agent Selector */}
            {agents.filter((a) => a.status === 'active').length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-2 py-1 text-xs text-fg-secondary">
                <Bot className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <select
                  value={selectedAgentId ?? ''}
                  onChange={(e) => onSelectAgent(e.target.value || null)}
                  aria-label={t.chat.activeAgent}
                  className="bg-transparent text-xs text-fg focus:outline-none max-w-[130px] truncate"
                >
                  <option value="">{t.chat.noAgent}</option>
                  {agents
                    .filter((a) => a.status === 'active')
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Model Parameters Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setParamsOpen((v) => !v)}
                title={t.chat.parameters}
                aria-label={t.chat.parameters}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-elevated text-fg-secondary hover:text-fg hover:border-border-strong transition-colors"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>

              {paramsOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setParamsOpen(false)} />
                  <div className="absolute bottom-10 start-0 z-40 w-64 rounded-xl border border-border-strong bg-surface p-3.5 shadow-modal space-y-3">
                    <div className="text-xs font-semibold text-fg">{t.chat.parameters}</div>
                    <div>
                      <div className="flex justify-between text-[11px] text-fg-secondary mb-1">
                        <span>{t.chat.temperature}</span>
                        <span className="font-mono" dir="ltr">
                          {temperature.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={temperature}
                        onChange={(e) => onChangeTemperature(Number.parseFloat(e.target.value))}
                        className="w-full accent-current"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-fg-secondary mb-1">
                        <span>{t.chat.maxTokens}</span>
                        <span className="font-mono" dir="ltr">
                          {maxTokens}
                        </span>
                      </div>
                      <input
                        type="number"
                        min={64}
                        max={128000}
                        step={256}
                        value={maxTokens}
                        onChange={(e) =>
                          onChangeMaxTokens(
                            Math.max(64, Math.min(128000, Number.parseInt(e.target.value || '2048', 10))),
                          )
                        }
                        dir="ltr"
                        className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1 text-xs font-mono text-fg focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div>
            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                title={t.chat.stop}
                aria-label={t.chat.stop}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg hover:opacity-90 transition-opacity"
              >
                <Square className="h-3 w-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!value.trim() || !hasOperationalSelection || isUploading}
                title={t.chat.send}
                aria-label={t.chat.send}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg disabled:opacity-30 hover:opacity-90 transition-opacity"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

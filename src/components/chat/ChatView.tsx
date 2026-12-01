'use client';

import React, { useEffect, useRef } from 'react';
import {
  Bot,
  FileSpreadsheet,
  FileText,
  Globe,
  KeyRound,
  Menu,
  Moon,
  Sun,
  Terminal,
  Workflow,
} from 'lucide-react';
import { AuroraMark } from '@/components/brand/AuroraMark';
import { ChatComposer } from '@/components/chat/ChatComposer';
import { MessageItem } from '@/components/chat/MessageItem';
import { isProviderOperationalForRouting } from '@/components/chat/ModelSelector';
import { SuggestionBar } from '@/components/chat/SuggestionBar';
import { TaskStatusBanner, type LiveTaskStatus } from '@/components/chat/TaskStatusBanner';
import { useI18n } from '@/i18n';
import { useTheme } from '@/components/ui/ThemeProvider';
import type {
  AgentRecord,
  ConversationRecord,
  FileRecord,
  MessageRecord,
  ModelRecord,
  ProviderRecord,
  SuggestionRecord,
  Workspace,
} from '@/types/domain';

export function ChatView({
  workspace,
  conversation,
  messages,
  loadingMessages,
  composerText,
  onChangeComposerText,
  onSendMessage,
  onStopStream,
  isStreaming,
  liveTaskStatus,
  suggestions,
  onTriggerSuggestion,
  onDismissSuggestion,
  onEditResubmit,
  onRegenerate,
  onRetry,
  attachedFiles,
  isUploading,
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
  onOpenMobileSidebar,
}: {
  workspace: Workspace | null;
  conversation: ConversationRecord | null;
  messages: MessageRecord[];
  loadingMessages: boolean;
  composerText: string;
  onChangeComposerText: (v: string) => void;
  onSendMessage: (overridePrompt?: string) => void;
  onStopStream: () => void;
  isStreaming: boolean;
  liveTaskStatus: LiveTaskStatus | null;
  suggestions: SuggestionRecord[];
  onTriggerSuggestion: (s: SuggestionRecord) => void;
  onDismissSuggestion: (id: string) => void;
  onEditResubmit: (messageId: string, newContent: string) => void;
  onRegenerate: (assistantMessageId: string) => void;
  onRetry: (failedMessage: MessageRecord) => void;
  attachedFiles: FileRecord[];
  isUploading: boolean;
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
  onOpenMobileSidebar: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const hasOperationalProvider = providers.some(isProviderOperationalForRouting);
  const activeAgent = agents.find((a) => a.id === selectedAgentId);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages.length, isStreaming]);

  const starterCards =
    locale === 'fa'
      ? [
          {
            icon: Terminal,
            title: 'طراحی معماری نرم‌افزار',
            prompt:
              'یک معماری مقیاس‌پذیر میکروسرویس همراه با مدیریت خطا، کشینگ و صف پیام طراحی کن.',
          },
          {
            icon: FileText,
            title: 'تحلیل و خلاصه‌سازی اسناد',
            prompt:
              'ساختار استاندارد یک گزارش تحلیل ریسک فنی و امنیتی سازمانی را به صورت جدول تدوین کن.',
          },
          {
            icon: Workflow,
            title: 'طراحی عامل هوشمند (AI Agent)',
            prompt:
              'مشخصات کامل و System Prompt یک عامل هوشمند برای بازبینی خودکار کدهای TypeScript طراحی کن.',
          },
          {
            icon: FileSpreadsheet,
            title: 'مدل‌سازی داده و شاخص‌های کلیدی',
            prompt:
              'مهم‌ترین شاخص‌های کلیدی عملکرد (KPI) برای پایش یک پلتفرم SaaS سازمانی همراه با فرمول محاسبه را بنویس.',
          },
        ]
      : [
          {
            icon: Terminal,
            title: 'System Architecture Review',
            prompt:
              'Design a fault-tolerant event-driven backend architecture with idempotency, rate limiting, and observability.',
          },
          {
            icon: FileText,
            title: 'Executive Document Synthesis',
            prompt:
              'Draft a structured technical due-diligence checklist for evaluating enterprise AI vendors.',
          },
          {
            icon: Workflow,
            title: 'Design an Autonomous Agent',
            prompt:
              'Help me design a specialized AI agent with system instructions, tool policies, and evaluation criteria.',
          },
          {
            icon: FileSpreadsheet,
            title: 'Quantitative & Data Modeling',
            prompt:
              'Create a SaaS unit-economics cohort analysis framework with formulas and SQL query templates.',
          },
        ];

  return (
    <div className="flex h-screen flex-1 flex-col bg-canvas min-w-0">
      {/* Clean Header Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-border px-4 bg-canvas/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open menu"
            className="lg:hidden rounded-lg border border-border bg-surface p-1.5 text-fg-secondary hover:text-fg"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-xs sm:text-sm font-semibold text-fg" dir="auto">
                {conversation ? conversation.title : workspace?.name ?? t.app.name}
              </h1>
              {activeAgent && (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-[10px] font-medium text-fg-secondary shrink-0">
                  <Bot className="h-3 w-3" />
                  <span>{activeAgent.name}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLocale(locale === 'en' ? 'fa' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] text-fg-secondary hover:text-fg hover:bg-elevated transition-colors"
          >
            <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{locale === 'en' ? 'فارسی' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-fg-secondary hover:text-fg hover:bg-elevated transition-colors"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </header>

      {/* Scrollable Conversation Body */}
      <div className="flex-1 overflow-y-auto">
        {loadingMessages ? (
          <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
            <div className="h-16 rounded-xl bg-surface border border-border animate-pulse" />
            <div className="h-24 rounded-xl bg-surface border border-border animate-pulse" />
          </div>
        ) : messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10">
            <div className="text-center space-y-3 mb-8">
              <div className="flex justify-center">
                <AuroraMark size={40} />
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-fg-muted">
                {t.chat.emptyEyebrow}
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-fg">
                {t.chat.emptyTitle}
              </h2>
              <p className="mx-auto max-w-lg text-xs sm:text-sm text-fg-secondary leading-relaxed">
                {t.chat.emptySubtitle}
              </p>
            </div>

            {/* Honest Provider Configuration Callout when no provider is connected */}
            {!hasOperationalProvider && (
              <div className="mb-8 rounded-2xl border border-border-strong bg-surface p-5 shadow-panel">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-fg">
                      <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                      <span>{t.chat.noProviderBannerTitle}</span>
                    </div>
                    <p className="text-xs text-fg-secondary leading-relaxed">
                      {t.chat.noProviderBannerBody}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenProviders}
                    className="shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg hover:opacity-90 transition-opacity"
                  >
                    {t.chat.configureProviderCta}
                  </button>
                </div>
              </div>
            )}

            {/* Starter Prompt Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {starterCards.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (hasOperationalProvider) {
                        onSendMessage(card.prompt);
                      } else {
                        onChangeComposerText(card.prompt);
                      }
                    }}
                    className="group flex items-start gap-3 rounded-xl border border-border bg-surface p-3.5 text-start hover:border-border-strong hover:bg-elevated transition-colors"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-fg-secondary group-hover:text-fg">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-fg">{card.title}</div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-fg-secondary leading-relaxed">
                        {card.prompt}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-6">
            {messages.map((msg, idx) => (
              <MessageItem
                key={msg.id}
                message={msg}
                isStreaming={isStreaming && idx === messages.length - 1 && msg.role === 'assistant'}
                onEditResubmit={onEditResubmit}
                onRegenerate={onRegenerate}
                onRetry={onRetry}
              />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Live Contextual Task Status */}
      <TaskStatusBanner status={liveTaskStatus} />

      {/* Context-Aware Suggestions */}
      {!isStreaming && messages.length > 0 && (
        <SuggestionBar
          suggestions={suggestions}
          onTrigger={onTriggerSuggestion}
          onDismiss={onDismissSuggestion}
        />
      )}

      {/* Composer */}
      <ChatComposer
        value={composerText}
        onChange={onChangeComposerText}
        onSend={() => onSendMessage()}
        onStop={onStopStream}
        isStreaming={isStreaming}
        isUploading={isUploading}
        attachedFiles={attachedFiles}
        onUploadFiles={onUploadFiles}
        onRemoveFile={onRemoveFile}
        providers={providers}
        models={models}
        selectedProviderId={selectedProviderId}
        selectedModelId={selectedModelId}
        onSelectModel={onSelectModel}
        agents={agents}
        selectedAgentId={selectedAgentId}
        onSelectAgent={onSelectAgent}
        temperature={temperature}
        onChangeTemperature={onChangeTemperature}
        maxTokens={maxTokens}
        onChangeMaxTokens={onChangeMaxTokens}
        onOpenProviders={onOpenProviders}
      />
    </div>
  );
}

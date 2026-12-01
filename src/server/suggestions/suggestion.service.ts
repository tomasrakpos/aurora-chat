import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { classifyTaskIntent, type TaskIntentCategory } from '@/server/status/task-status.service';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { Locale, SuggestionAction, SuggestionRecord } from '@/types/domain';

interface CandidateSuggestion {
  text: string;
  action: SuggestionAction;
}

function buildSuggestionsByIntent(
  intent: TaskIntentCategory,
  locale: Locale,
  options: { hasAgent?: boolean; hasMultipleProviders?: boolean } = {},
): CandidateSuggestion[] {
  const isFa = locale === 'fa';

  switch (intent) {
    case 'document_analysis':
      return isFa
        ? [
            {
              text: 'خلاصه مدیریتی در ۵ نکته کلیدی استخراج کن',
              action: { type: 'prompt', prompt: 'این سند را در ۵ نکته کلیدی مدیریتی خلاصه کن.' },
            },
            {
              text: 'نکات مهم، ریسک‌ها و تعهدات را فهرست کن',
              action: {
                type: 'prompt',
                prompt: 'تمام اطلاعات کلیدی، اعداد مهم و ریسک‌های موجود در این سند را به صورت جدول استخراج کن.',
              },
            },
            {
              text: 'تبدیل محتوای سند به یادداشت ساختاریافته',
              action: {
                type: 'prompt',
                prompt: 'محتوای این سند را به یادداشت‌های ساختاریافته با سرفصل‌های مشخص تبدیل کن.',
              },
            },
            {
              text: 'طراحی پرسش‌های تحلیلی از متن سند',
              action: {
                type: 'prompt',
                prompt: '۵ پرسش عمیق و کلیدی بر اساس محتوای این سند به همراه پاسخ کوتاه تولید کن.',
              },
            },
          ]
        : [
            {
              text: 'Summarize into 5 executive takeaways',
              action: {
                type: 'prompt',
                prompt: 'Summarize this document into 5 concise executive takeaways.',
              },
            },
            {
              text: 'Extract key figures, dates, and obligations',
              action: {
                type: 'prompt',
                prompt: 'Extract all key metrics, dates, entities, and obligations into a structured Markdown table.',
              },
            },
            {
              text: 'Convert document into structured notes',
              action: {
                type: 'prompt',
                prompt: 'Convert the document into structured hierarchical study and action notes.',
              },
            },
            {
              text: 'Generate critical review questions',
              action: {
                type: 'prompt',
                prompt: 'Generate 5 insightful analytical questions raised by this document.',
              },
            },
          ];

    case 'workspace_room':
      return isFa
        ? [
            {
              text: 'ایجاد یک فضای کاری مجزا',
              action: { type: 'create_workspace', suggestedName: 'فضای کاری پروژه' },
            },
            {
              text: 'ساخت عامل هوشمند اختصاصی برای این فضا',
              action: { type: 'create_agent', suggestedName: 'دستیار تخصصی پروژه' },
            },
            {
              text: 'افزودن یا پیکربندی ارائه‌دهنده مدل',
              action: { type: 'navigate', view: 'providers' },
            },
          ]
        : [
            {
              text: 'Create another dedicated workspace',
              action: { type: 'create_workspace', suggestedName: 'Engineering Workspace' },
            },
            {
              text: 'Create a dedicated AI agent',
              action: { type: 'create_agent', suggestedName: 'Workspace Specialist' },
            },
            {
              text: 'Configure providers & default models',
              action: { type: 'navigate', view: 'providers' },
            },
          ];

    case 'agent_builder':
      return isFa
        ? [
            {
              text: 'باز کردن کارگاه ساخت عامل هوشمند',
              action: { type: 'create_agent', suggestedName: 'عامل تحلیلگر سازمانی' },
            },
            {
              text: 'تدوین دستورالعمل سیستمی دقیق‌تر (System Prompt)',
              action: {
                type: 'prompt',
                prompt: 'یک System Prompt حرفه‌ای و ساختاریافته همراه با قوانین خروجی و محدودیت‌ها برای این عامل بنویس.',
              },
            },
            {
              text: 'مدیریت ابزارها و اجرای آزمایشی عامل',
              action: { type: 'navigate', view: 'agents' },
            },
          ]
        : [
            {
              text: 'Open AI Agent Builder with this spec',
              action: { type: 'create_agent', suggestedName: 'Enterprise Analyst Agent' },
            },
            {
              text: 'Refine the agent system prompt & guardrails',
              action: {
                type: 'prompt',
                prompt: 'Write a production-grade system prompt for this agent including role boundaries, tool policies, and output schema.',
              },
            },
            {
              text: 'Configure tools and test agent execution',
              action: { type: 'navigate', view: 'agents' },
            },
          ];

    case 'code_engineering':
      return isFa
        ? [
            {
              text: 'نوشتن تست‌های واحد (Unit Tests) برای این کد',
              action: {
                type: 'prompt',
                prompt: 'برای این پیاده‌سازی تست‌های واحد جامع شامل حالت‌های مرزی و خطا بنویس.',
              },
            },
            {
              text: 'بررسی امنیتی و بهبود کارایی',
              action: {
                type: 'prompt',
                prompt: 'این کد را از نظر آسیب‌پذیری‌های امنیتی، مدیریت خطا و پیچیدگی زمانی بررسی و بهینه‌سازی کن.',
              },
            },
            {
              text: 'ساخت عامل بازبین کد (Code Reviewer)',
              action: { type: 'create_agent', suggestedName: 'بازبین ارشد معماری' },
            },
          ]
        : [
            {
              text: 'Generate comprehensive unit & edge-case tests',
              action: {
                type: 'prompt',
                prompt: 'Write comprehensive unit and edge-case tests for the solution above.',
              },
            },
            {
              text: 'Audit for security & performance bottlenecks',
              action: {
                type: 'prompt',
                prompt: 'Review this implementation for security edge cases, error handling, and performance optimizations.',
              },
            },
            {
              text: 'Create a dedicated Code Architecture Agent',
              action: { type: 'create_agent', suggestedName: 'Principal Code Reviewer' },
            },
          ];

    case 'data_analysis':
      return isFa
        ? [
            {
              text: 'استخراج شاخص‌های کلیدی عملکرد (KPIs)',
              action: {
                type: 'prompt',
                prompt: 'مهم‌ترین شاخص‌های عملکردی و ناهنجاری‌های آماری این داده‌ها را در قالب جدول ارائه کن.',
              },
            },
            {
              text: 'پیشنهاد اقدامات عملی بر اساس داده‌ها',
              action: {
                type: 'prompt',
                prompt: 'بر اساس این تحلیل، ۳ تصمیم راهبردی قابل اجرا همراه با ارزیابی اثرگذاری پیشنهاد بده.',
              },
            },
          ]
        : [
            {
              text: ' tabulate KPIs and statistical outliers',
              action: {
                type: 'prompt',
                prompt: 'Present the primary KPIs, trends, and statistical anomalies in a clean Markdown table.',
              },
            },
            {
              text: 'Propose 3 data-backed strategic actions',
              action: {
                type: 'prompt',
                prompt: 'Based on these findings, recommend 3 prioritized strategic actions with expected impact.',
              },
            },
          ];

    default:
      return isFa
        ? [
            {
              text: 'تبدیل پاسخ به فهرست اقدامات گام‌به‌گام',
              action: {
                type: 'prompt',
                prompt: 'این موضوع را به یک برنامه اجرایی دقیق و گام‌به‌گام تبدیل کن.',
              },
            },
            ...(options.hasAgent
              ? []
              : [
                  {
                    text: 'ساخت یک عامل تخصصی برای این حوزه',
                    action: { type: 'create_agent' as const },
                  },
                ]),
            {
              text: 'مشاهده داشبورد مصرف توکن و کارایی',
              action: { type: 'navigate', view: 'usage' },
            },
          ]
        : [
            {
              text: 'Turn this into an actionable step-by-step plan',
              action: {
                type: 'prompt',
                prompt: 'Break this down into a concrete, prioritized implementation checklist.',
              },
            },
            ...(options.hasAgent
              ? []
              : [
                  {
                    text: 'Create a specialized agent for this workflow',
                    action: { type: 'create_agent' as const },
                  },
                ]),
            {
              text: 'Inspect token usage & latency metrics',
              action: { type: 'navigate', view: 'usage' },
            },
          ];
  }
}

export async function generateAndSaveSuggestions(
  ctx: AuthenticatedContext,
  params: {
    conversationId: string;
    userPrompt: string;
    hasFiles?: boolean;
    hasPdf?: boolean;
    hasDataFile?: boolean;
    hasAgent?: boolean;
    locale?: Locale;
  },
): Promise<SuggestionRecord[]> {
  const intent = classifyTaskIntent(params.userPrompt, {
    hasFiles: params.hasFiles,
    hasPdf: params.hasPdf,
    hasDataFile: params.hasDataFile,
    hasAgent: params.hasAgent,
  });

  const candidates = buildSuggestionsByIntent(intent, params.locale ?? 'en', {
    hasAgent: params.hasAgent,
  }).slice(0, 3);

  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    // Clear older 'shown' suggestions for this conversation so UI stays clean
    await ctx.supabase
      .from('suggestions')
      .delete()
      .eq('conversation_id', params.conversationId)
      .eq('status', 'shown');

    const { data } = await ctx.supabase
      .from('suggestions')
      .insert(
        candidates.map((c) => ({
          user_id: ctx.userId,
          conversation_id: params.conversationId,
          text: c.text,
          action: c.action,
          status: 'shown',
        })),
      )
      .select('*');

    return (data ?? []).map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      conversation_id: row.conversation_id ? String(row.conversation_id) : null,
      text: String(row.text),
      action: row.action as SuggestionAction,
      status: row.status as SuggestionRecord['status'],
      created_at: String(row.created_at),
    }));
  }

  const db = readLocalDb();
  db.suggestions = db.suggestions.filter(
    (s) => !(s.conversation_id === params.conversationId && s.status === 'shown'),
  );
  const created: SuggestionRecord[] = candidates.map((c) => ({
    id: crypto.randomUUID(),
    user_id: ctx.userId,
    conversation_id: params.conversationId,
    text: c.text,
    action: c.action,
    status: 'shown',
    created_at: now,
  }));
  db.suggestions.push(...created);
  writeLocalDb(db);
  return created;
}

export async function listConversationSuggestions(
  ctx: AuthenticatedContext,
  conversationId: string,
): Promise<SuggestionRecord[]> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data } = await ctx.supabase
      .from('suggestions')
      .select('*')
      .eq('user_id', ctx.userId)
      .eq('conversation_id', conversationId)
      .eq('status', 'shown')
      .order('created_at', { ascending: false })
      .limit(4);

    return (data ?? []).map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      conversation_id: row.conversation_id ? String(row.conversation_id) : null,
      text: String(row.text),
      action: row.action as SuggestionAction,
      status: row.status as SuggestionRecord['status'],
      created_at: String(row.created_at),
    }));
  }

  const db = readLocalDb();
  return db.suggestions
    .filter(
      (s) =>
        s.user_id === ctx.userId &&
        s.conversation_id === conversationId &&
        s.status === 'shown',
    )
    .slice(-4);
}

export async function updateSuggestionStatus(
  ctx: AuthenticatedContext,
  suggestionId: string,
  status: 'accepted' | 'dismissed',
): Promise<void> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    await ctx.supabase
      .from('suggestions')
      .update({ status })
      .eq('id', suggestionId)
      .eq('user_id', ctx.userId);
    return;
  }
  const db = readLocalDb();
  const item = db.suggestions.find((s) => s.id === suggestionId && s.user_id === ctx.userId);
  if (item) {
    item.status = status;
    writeLocalDb(db);
  }
}

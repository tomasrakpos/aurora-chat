import type { Locale } from '@/types/domain';

export type TaskIntentCategory =
  | 'workspace_room'
  | 'document_analysis'
  | 'agent_builder'
  | 'code_engineering'
  | 'data_analysis'
  | 'translation'
  | 'general_inquiry';

export type ExecutionStageKey =
  | 'understanding'
  | 'document_extract'
  | 'context_prepare'
  | 'model_connect'
  | 'synthesizing'
  | 'persisting'
  | 'ready';

export function classifyTaskIntent(
  prompt: string,
  options: { hasFiles?: boolean; hasPdf?: boolean; hasDataFile?: boolean; hasAgent?: boolean } = {},
): TaskIntentCategory {
  const lower = prompt.toLowerCase();

  if (
    options.hasPdf ||
    options.hasFiles ||
    /\b(pdf|document|docx|report|contract|summarize file|analyze this file)\b|فایل|سند|پی‌دی‌اف|تحلیل این/i.test(
      lower,
    )
  ) {
    if (options.hasDataFile || /\b(csv|spreadsheet|dataset|metrics|table)\b|داده|جدول/i.test(lower)) {
      return 'data_analysis';
    }
    return 'document_analysis';
  }

  if (
    /\b(chat room|new workspace|create workspace|new room|setup workspace)\b|اتاق گفتگو|فضای کاری جدید|ساخت چت/i.test(
      lower,
    )
  ) {
    return 'workspace_room';
  }

  if (
    /\b(build an ai agent|create an agent|design an agent|system prompt|agent workflow)\b|ساخت عامل|طراحی عامل|ایجنت/i.test(
      lower,
    )
  ) {
    return 'agent_builder';
  }

  if (
    /\b(typescript|python|sql|react|function|refactor|bug|api|architecture|code|algorithm|regex)\b|کد|برنامه‌نویسی|معماری|باگ|تابع/i.test(
      lower,
    )
  ) {
    return 'code_engineering';
  }

  if (/\b(translate|persian|english|farsi|localize)\b|ترجمه|فارسی|انگلیسی/i.test(lower)) {
    return 'translation';
  }

  if (/\b(csv|json|revenue|statistics|kpi|cohort|forecast)\b|آمار|تحلیل داده|مالی/i.test(lower)) {
    return 'data_analysis';
  }

  return 'general_inquiry';
}

const STAGE_LABELS_EN: Record<TaskIntentCategory, Record<ExecutionStageKey, string>> = {
  workspace_room: {
    understanding: 'Understanding your workspace request…',
    document_extract: 'Inspecting attached workspace references…',
    context_prepare: 'Preparing conversation context and parameters…',
    model_connect: 'Configuring the selected AI model…',
    synthesizing: 'Drafting your workspace configuration response…',
    persisting: 'Saving your conversation state…',
    ready: 'Your workspace conversation is ready.',
  },
  document_analysis: {
    understanding: 'Receiving your document analysis request…',
    document_extract: 'Extracting and indexing document content…',
    context_prepare: 'Analyzing document structure and key sections…',
    model_connect: 'Dispatching structured context to the selected model…',
    synthesizing: 'Reviewing key findings and preparing your analysis…',
    persisting: 'Saving document insights to conversation history…',
    ready: 'Document analysis complete.',
  },
  agent_builder: {
    understanding: 'Understanding your AI agent requirements…',
    document_extract: 'Loading reference knowledge sources…',
    context_prepare: 'Designing agent instructions and capability scope…',
    model_connect: 'Connecting to preferred model endpoint…',
    synthesizing: 'Formulating agent specification and behavior…',
    persisting: 'Recording agent blueprint in conversation…',
    ready: 'Agent specification is ready.',
  },
  code_engineering: {
    understanding: 'Analyzing technical requirements and constraints…',
    document_extract: 'Reading attached source files and specifications…',
    context_prepare: 'Assembling architectural context from conversation…',
    model_connect: 'Routing engineering prompt to selected model…',
    synthesizing: 'Generating implementation and verifying structure…',
    persisting: 'Saving code solution to conversation…',
    ready: 'Engineering response complete.',
  },
  data_analysis: {
    understanding: 'Inspecting your analytical objective…',
    document_extract: 'Parsing dataset schema, rows, and fields…',
    context_prepare: 'Preparing structured data context…',
    model_connect: 'Sending dataset context to the AI model…',
    synthesizing: 'Synthesizing quantitative patterns and summary…',
    persisting: 'Saving analytical report…',
    ready: 'Data analysis is ready.',
  },
  translation: {
    understanding: 'Analyzing source language, tone, and terminology…',
    document_extract: 'Extracting text segments from attached files…',
    context_prepare: 'Preparing bilingual glossary context…',
    model_connect: 'Routing text to selected language model…',
    synthesizing: 'Crafting fluent localized translation…',
    persisting: 'Saving translated output…',
    ready: 'Translation complete.',
  },
  general_inquiry: {
    understanding: 'Understanding your request and intent…',
    document_extract: 'Reading attached workspace files…',
    context_prepare: 'Restoring relevant conversation context…',
    model_connect: 'Establishing secure connection to selected AI provider…',
    synthesizing: 'Composing structured response…',
    persisting: 'Saving response to workspace history…',
    ready: 'Response complete.',
  },
};

const STAGE_LABELS_FA: Record<TaskIntentCategory, Record<ExecutionStageKey, string>> = {
  workspace_room: {
    understanding: 'در حال بررسی درخواست فضای کاری شما…',
    document_extract: 'در حال بررسی فایل‌های مرجع پیوست‌شده…',
    context_prepare: 'در حال آماده‌سازی زمینه گفتگو و پارامترها…',
    model_connect: 'در حال پیکربندی مدل هوش مصنوعی انتخاب‌شده…',
    synthesizing: 'در حال تدوین پاسخ و ساختار فضای گفتگو…',
    persisting: 'در حال ذخیره‌سازی گفتگو در فضای کاری…',
    ready: 'گفتگوی شما آماده است.',
  },
  document_analysis: {
    understanding: 'در حال دریافت درخواست تحلیل سند…',
    document_extract: 'در حال استخراج و ساختاردهی محتوای سند…',
    context_prepare: 'در حال تحلیل ساختار و بخش‌های کلیدی سند…',
    model_connect: 'در حال ارسال محتوای سند به مدل انتخاب‌شده…',
    synthesizing: 'در حال بررسی نکات کلیدی و آماده‌سازی تحلیل…',
    persisting: 'در حال ذخیره نتایج تحلیل در تاریخچه گفتگو…',
    ready: 'تحلیل سند تکمیل شد.',
  },
  agent_builder: {
    understanding: 'در حال بررسی نیازمندی‌های عامل هوشمند شما…',
    document_extract: 'در حال بارگذاری منابع دانش پیوست‌شده…',
    context_prepare: 'در حال طراحی دستورالعمل و ابزارهای عامل…',
    model_connect: 'در حال اتصال به مدل هوش مصنوعی منتخب…',
    synthesizing: 'در حال تدوین معماری و رفتار عامل…',
    persisting: 'در حال ذخیره مشخصات عامل در گفتگو…',
    ready: 'طراحی عامل هوشمند آماده است.',
  },
  code_engineering: {
    understanding: 'در حال تحلیل نیازمندی‌های فنی و معماری کد…',
    document_extract: 'در حال خواندن فایل‌های کد پیوست‌شده…',
    context_prepare: 'در حال بازیابی زمینه فنی گفتگو…',
    model_connect: 'در حال ارسال درخواست مهندسی به مدل منتخب…',
    synthesizing: 'در حال نگارش کد و بررسی ساختار فنی…',
    persisting: 'در حال ذخیره راه‌حل فنی…',
    ready: 'پاسخ مهندسی آماده است.',
  },
  data_analysis: {
    understanding: 'در حال بررسی هدف تحلیل داده‌ها…',
    document_extract: 'در حال استخراج ستون‌ها و رکوردهای فایل داده…',
    context_prepare: 'در حال آماده‌سازی ساختار داده‌ها…',
    model_connect: 'در حال ارسال داده‌ها به مدل هوش مصنوعی…',
    synthesizing: 'در حال استخراج الگوها و تدوین گزارش تحلیلی…',
    persisting: 'در حال ذخیره گزارش تحلیلی…',
    ready: 'گزارش تحلیلی آماده است.',
  },
  translation: {
    understanding: 'در حال بررسی زبان مبدا، لحن و اصطلاحات تخصصی…',
    document_extract: 'در حال استخراج متن فایل پیوست‌شده…',
    context_prepare: 'در حال آماده‌سازی زمینه ترجمه دوزبانه…',
    model_connect: 'در حال اتصال به مدل زبانی منتخب…',
    synthesizing: 'در حال نگارش ترجمه دقیق و روان…',
    persisting: 'در حال ذخیره متن ترجمه‌شده…',
    ready: 'ترجمه کامل شد.',
  },
  general_inquiry: {
    understanding: 'در حال درک دقیق درخواست شما…',
    document_extract: 'در حال بررسی اسناد پیوست‌شده…',
    context_prepare: 'در حال بازیابی زمینه گفتگو…',
    model_connect: 'در حال برقراری ارتباط امن با ارائه‌دهنده مدل…',
    synthesizing: 'در حال نگارش پاسخ ساختاریافته…',
    persisting: 'در حال ذخیره پاسخ در تاریخچه فضای کاری…',
    ready: 'پاسخ آماده است.',
  },
};

export function getContextualStageMessage(
  intent: TaskIntentCategory,
  stage: ExecutionStageKey,
  locale: Locale = 'en',
): string {
  const table = locale === 'fa' ? STAGE_LABELS_FA : STAGE_LABELS_EN;
  return table[intent][stage];
}

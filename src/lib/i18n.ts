/**
 * Localization: English + Persian (فارسی) with full RTL support.
 * Dictionary-based — no hardcoded chrome strings in components.
 */

export type Locale = 'en' | 'fa';
export const LOCALES: Locale[] = ['en', 'fa'];
export const RTL_LOCALES: Locale[] = ['fa'];

export const FONT_STACK: Record<Locale, string> = {
  en: "'Inter', 'Vazirmatn', ui-sans-serif, system-ui, sans-serif",
  fa: "'Vazirmatn', 'Inter', ui-sans-serif, system-ui, sans-serif"
};

const en = {
  appName: 'Aurora',
  appSuffix: 'Workspace',
  tagline: 'The enterprise AI agent workspace',
  nav: {
    chat: 'Chat',
    agents: 'Agents',
    providers: 'Providers',
    usage: 'Usage',
    settings: 'Settings'
  },
  sidebar: {
    newChat: 'New chat',
    search: 'Search conversations…',
    recents: 'Recents',
    workspaces: 'Workspaces',
    newWorkspace: 'New workspace',
    collapse: 'Collapse sidebar',
    expand: 'Expand sidebar',
    signOut: 'Sign out',
    pinned: 'Pinned'
  },
  chat: {
    placeholder: 'Message Aurora…',
    send: 'Send',
    stop: 'Stop',
    model: 'Model',
    chooseModel: 'Choose a model',
    noProviders: 'No AI provider connected yet',
    noProvidersCta: 'Connect your first provider',
    emptyTitle: 'Where do we start?',
    emptySubtitle: 'Ask anything, or pick a starting point below.',
    attachFile: 'Attach a file',
    regenerate: 'Regenerate',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    copy: 'Copy',
    copied: 'Copied',
    thinking: 'Working through it'
  },
  providers: {
    title: 'Providers',
    subtitle: 'Connect the AI providers you trust. Keys are encrypted at rest and never leave the server.',
    add: 'Add provider',
    empty: 'No providers yet',
    emptyHint: 'Add OpenAI, Anthropic, Gemini or any OpenAI-compatible endpoint to start.',
    name: 'Provider name',
    type: 'Type',
    baseUrl: 'Base URL',
    apiKey: 'API key',
    defaultModel: 'Default model',
    customModel: 'Custom model ID',
    organizationId: 'Organization ID',
    projectId: 'Project ID',
    customHeaders: 'Custom headers (JSON)',
    description: 'Description',
    save: 'Save provider',
    test: 'Test connection',
    testing: 'Testing…',
    edit: 'Edit',
    delete: 'Delete',
    enable: 'Enable',
    disable: 'Disable',
    status: {
      unknown: 'Not tested',
      operational: 'Operational',
      error: 'Error',
      testing: 'Testing'
    },
    credentialStored: 'Encrypted credential stored',
    credentialMissing: 'No credential configured',
    discoverModels: 'Discover models',
    discovering: 'Discovering…',
    keyNeverShown: 'Keys are never shown again after saving.'
  },
  agents: {
    title: 'Agents',
    subtitle: 'Purpose-built AI agents that execute structured tasks with real provider connections.',
    create: 'Create agent',
    empty: 'No agents yet',
    emptyHint: 'Create an agent with system instructions, a model and tools.',
    name: 'Agent name',
    description: 'Description',
    instructions: 'System instructions',
    model: 'Model',
    temperature: 'Temperature',
    maxTokens: 'Max output tokens',
    tools: 'Built-in tools',
    memory: 'Memory',
    memoryConversation: 'Conversation context',
    memoryNone: 'Stateless',
    statusActive: 'Active',
    statusPaused: 'Paused',
    duplicate: 'Duplicate',
    run: 'Run agent',
    taskPlaceholder: 'Describe the task…',
    execution: 'Execution',
    history: 'Execution history',
    noHistory: 'No executions yet'
  },
  usage: {
    title: 'Usage',
    subtitle: 'Token consumption, latency and reliability across your providers.',
    requests: 'Requests',
    tokens: 'Total tokens',
    avgLatency: 'Avg. latency',
    errorRate: 'Error rate',
    estCost: 'Estimated cost',
    byProvider: 'By provider',
    recent: 'Recent activity',
    noData: 'No usage recorded yet — send your first message.',
    notReported: 'Not reported by provider'
  },
  settings: {
    title: 'Settings',
    subtitle: 'Profile, appearance and defaults.',
    profile: 'Profile',
    fullName: 'Full name',
    username: 'Username',
    appearance: 'Appearance',
    theme: 'Theme',
    dark: 'Dark',
    light: 'Light',
    system: 'System',
    language: 'Language',
    defaults: 'Defaults',
    defaultProvider: 'Default provider',
    defaultModel: 'Default model',
    save: 'Save changes',
    saved: 'Saved'
  },
  common: {
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    rename: 'Rename',
    close: 'Close',
    loading: 'Loading…',
    error: 'Something went wrong',
    retry: 'Retry',
    empty: 'Nothing here yet'
  }
};

export type Messages = typeof en;

const fa: Messages = {
  appName: 'آرورا',
  appSuffix: 'ورکس‌پیس',
  tagline: 'فضای کاری هوشمند سازمانی برای عامل‌های هوش مصنوعی',
  nav: { chat: 'گفت‌وگو', agents: 'عامل‌ها', providers: 'ارائه‌دهندگان', usage: 'مصرف', settings: 'تنظیمات' },
  sidebar: {
    newChat: 'گفت‌وگوی جدید',
    search: 'جستجوی گفت‌وگوها…',
    recents: 'گفت‌وگوهای اخیر',
    workspaces: 'فضاهای کاری',
    newWorkspace: 'فضای کاری جدید',
    collapse: 'بستن نوار کناری',
    expand: 'باز کردن نوار کناری',
    signOut: 'خروج از حساب',
    pinned: 'سنجاق‌شده'
  },
  chat: {
    placeholder: 'پیامی به آرورا بنویسید…',
    send: 'ارسال',
    stop: 'توقف',
    model: 'مدل',
    chooseModel: 'انتخاب مدل',
    noProviders: 'هنوز ارائه‌دهنده‌ای متصل نشده است',
    noProvidersCta: 'اتصال اولین ارائه‌دهنده',
    emptyTitle: 'از کجا شروع کنیم؟',
    emptySubtitle: 'هر چیزی بپرسید یا یکی از نقطه‌های شروع را انتخاب کنید.',
    attachFile: 'پیوست فایل',
    regenerate: 'بازتولید پاسخ',
    edit: 'ویرایش',
    save: 'ذخیره',
    cancel: 'انصراف',
    copy: 'کپی',
    copied: 'کپی شد',
    thinking: 'در حال پردازش'
  },
  providers: {
    title: 'ارائه‌دهندگان',
    subtitle: 'ارائه‌دهندگان هوش مصنوعی مورد اعتماد خود را متصل کنید. کلیدها رمزنگاری می‌شوند و هرگز از سرور خارج نمی‌شوند.',
    add: 'افزودن ارائه‌دهنده',
    empty: 'هنوز ارائه‌دهنده‌ای ندارید',
    emptyHint: 'OpenAI ،Anthropic ،Gemini یا هر endpoint سازگار را اضافه کنید.',
    name: 'نام ارائه‌دهنده',
    type: 'نوع',
    baseUrl: 'آدرس پایه',
    apiKey: 'کلید API',
    defaultModel: 'مدل پیش‌فرض',
    customModel: 'شناسه مدل سفارشی',
    organizationId: 'شناسه سازمان',
    projectId: 'شناسه پروژه',
    customHeaders: 'هدرهای سفارشی (JSON)',
    description: 'توضیحات',
    save: 'ذخیره ارائه‌دهنده',
    test: 'تست اتصال',
    testing: 'در حال تست…',
    edit: 'ویرایش',
    delete: 'حذف',
    enable: 'فعال‌سازی',
    disable: 'غیرفعال‌سازی',
    status: { unknown: 'تست نشده', operational: 'عملیاتی', error: 'خطا', testing: 'در حال تست' },
    credentialStored: 'اعتبارنامه رمزنگاری‌شده ذخیره شد',
    credentialMissing: 'اعتبارنامه‌ای ثبت نشده',
    discoverModels: 'کشف مدل‌ها',
    discovering: 'در حال کشف…',
    keyNeverShown: 'کلیدها پس از ذخیره دیگر نمایش داده نمی‌شوند.'
  },
  agents: {
    title: 'عامل‌ها',
    subtitle: 'عامل‌های هوش مصنوعی مخصوص کار که با اتصال واقعی به ارائه‌دهنده‌ها وظایف ساخت‌یافته را اجرا می‌کنند.',
    create: 'ساخت عامل',
    empty: 'هنوز عاملی ندارید',
    emptyHint: 'عاملی با دستورالعمل سیستمی، مدل و ابزار بسازید.',
    name: 'نام عامل',
    description: 'توضیحات',
    instructions: 'دستورالعمل سیستمی',
    model: 'مدل',
    temperature: 'دما (Temperature)',
    maxTokens: 'حداکثر توکن خروجی',
    tools: 'ابزارهای داخلی',
    memory: 'حافظه',
    memoryConversation: 'بافت گفت‌وگو',
    memoryNone: 'بدون حافظه',
    statusActive: 'فعال',
    statusPaused: 'متوقف',
    duplicate: 'تکثیر',
    run: 'اجرای عامل',
    taskPlaceholder: 'وظیفه را توصیف کنید…',
    execution: 'اجرا',
    history: 'تاریخچه اجراها',
    noHistory: 'هنوز اجرایی ثبت نشده است'
  },
  usage: {
    title: 'مصرف',
    subtitle: 'مصرف توکن، تأخیر و قابلیت‌اطمینان در ارائه‌دهندگان شما.',
    requests: 'درخواست‌ها',
    tokens: 'مجموع توکن‌ها',
    avgLatency: 'میانگین تأخیر',
    errorRate: 'نرخ خطا',
    estCost: 'هزینه تخمینی',
    byProvider: 'بر اساس ارائه‌دهنده',
    recent: 'فعالیت اخیر',
    noData: 'هنوز مصرفی ثبت نشده — اولین پیام را بفرستید.',
    notReported: 'گزارش نشده توسط ارائه‌دهنده'
  },
  settings: {
    title: 'تنظیمات',
    subtitle: 'پروفایل، ظاهر و مقادیر پیش‌فرض.',
    profile: 'پروفایل',
    fullName: 'نام کامل',
    username: 'نام کاربری',
    appearance: 'ظاهر',
    theme: 'پوسته',
    dark: 'تیره',
    light: 'روشن',
    system: 'سیستم',
    language: 'زبان',
    defaults: 'پیش‌فرض‌ها',
    defaultProvider: 'ارائه‌دهنده پیش‌فرض',
    defaultModel: 'مدل پیش‌فرض',
    save: 'ذخیره تغییرات',
    saved: 'ذخیره شد'
  },
  common: {
    cancel: 'انصراف',
    confirm: 'تأیید',
    delete: 'حذف',
    rename: 'تغییر نام',
    close: 'بستن',
    loading: 'در حال بارگذاری…',
    error: 'خطایی رخ داد',
    retry: 'تلاش دوباره',
    empty: 'اینجا فعلاً خالی است'
  }
};

export const DICTIONARIES: Record<Locale, Messages> = { en, fa };

export function isRtl(locale: Locale) {
  return RTL_LOCALES.includes(locale);
}

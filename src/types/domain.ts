export type Locale = 'en' | 'fa';
export type ThemeMode = 'dark' | 'light' | 'system';

export type ProviderType =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'
  | 'deepseek'
  | 'groq'
  | 'together'
  | 'mistral'
  | 'ollama'
  | 'openai_compatible'
  | 'custom';

export type ProviderConnectionStatus = 'unknown' | 'operational' | 'error' | 'testing';

export interface Profile {
  id: string;
  email?: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  locale: Locale;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  theme: ThemeMode;
  locale: Locale;
  sidebar_collapsed: boolean;
  default_provider_id: string | null;
  default_model: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  default_provider_id: string | null;
  default_model: string | null;
  color: string;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ProviderRecord {
  id: string;
  user_id: string;
  name: string;
  type: ProviderType;
  base_url: string | null;
  api_endpoint: string | null;
  default_model: string | null;
  custom_model_id: string | null;
  organization_id: string | null;
  project_id: string | null;
  custom_headers: Record<string, string>;
  description: string | null;
  is_enabled: boolean;
  status: ProviderConnectionStatus;
  last_tested_at: string | null;
  last_error: string | null;
  has_credentials: boolean;
  key_hint: string | null;
  credential_valid?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ModelRecord {
  id: string;
  provider_id: string;
  model_id: string;
  name: string | null;
  description: string | null;
  context_window: number | null;
  is_custom: boolean;
  is_free: boolean;
  is_enabled: boolean;
  capabilities: {
    vision?: boolean;
    streaming?: boolean;
    tools?: boolean;
    inputCostPer1M?: number;
    outputCostPer1M?: number;
  };
  created_at: string;
}

export type AgentIconKey =
  | 'bot'
  | 'cpu'
  | 'terminal'
  | 'file-search'
  | 'shield'
  | 'sparkles'
  | 'workflow'
  | 'database'
  | 'globe'
  | 'layers';

export interface AgentToolRecord {
  id: string;
  agent_id: string;
  tool_key: string;
  name: string;
  description: string | null;
  config: Record<string, unknown>;
  is_enabled: boolean;
  created_at: string;
}

export interface AgentRecord {
  id: string;
  user_id: string;
  workspace_id: string | null;
  name: string;
  description: string | null;
  avatar: {
    icon: AgentIconKey;
    tint: string;
  };
  system_instructions: string;
  provider_id: string | null;
  model: string | null;
  temperature: number;
  max_tokens: number;
  tools: string[];
  agent_tools?: AgentToolRecord[];
  knowledge: Array<{ id: string; name: string; type: 'file' | 'note'; content?: string }>;
  memory_setting: 'none' | 'conversation';
  permissions: {
    allowWeb: boolean;
    allowFiles: boolean;
    requireApproval?: boolean;
  };
  status: 'active' | 'paused' | 'archived';
  created_at: string;
  updated_at: string;
}

export type ExecutionLifecycleStatus =
  | 'queued'
  | 'initializing'
  | 'planning'
  | 'executing'
  | 'using_tool'
  | 'processing'
  | 'waiting_for_user'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ExecutionEventRecord {
  id: string;
  execution_id: string;
  seq: number;
  type: 'status' | 'plan' | 'step' | 'tool_call' | 'tool_result' | 'log' | 'error' | 'complete';
  label: string;
  detail: string | null;
  created_at: string;
}

export interface AgentExecutionRecord {
  id: string;
  agent_id: string;
  user_id: string;
  workspace_id: string | null;
  conversation_id: string | null;
  task: string;
  status: ExecutionLifecycleStatus;
  current_step: string | null;
  progress: number;
  result: string | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  events?: ExecutionEventRecord[];
}

export interface ConversationRecord {
  id: string;
  workspace_id: string;
  title: string;
  agent_id: string | null;
  pinned: boolean;
  archived: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';
export type MessageStatus = 'streaming' | 'complete' | 'error' | 'cancelled';

export interface FileAttachmentRef {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
}

export interface MessageRecord {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  provider_id: string | null;
  model: string | null;
  status: MessageStatus;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  duration_ms: number | null;
  metadata: {
    attachments?: FileAttachmentRef[];
    error?: string;
    agent_id?: string | null;
    temperature?: number;
  };
  edited_at: string | null;
  created_at: string;
}

export interface FileRecord {
  id: string;
  user_id: string;
  workspace_id: string | null;
  conversation_id: string | null;
  name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  extracted_text: string | null;
  metadata: {
    pageCount?: number;
    wordCount?: number;
    charCount?: number;
    previewDataUrl?: string;
    format?: string;
  };
  created_at: string;
}

export type SuggestionAction =
  | { type: 'prompt'; prompt: string }
  | { type: 'navigate'; view: 'providers' | 'agents' | 'usage' | 'settings' }
  | { type: 'create_workspace'; suggestedName?: string }
  | { type: 'create_agent'; suggestedName?: string };

export interface SuggestionRecord {
  id: string;
  user_id: string;
  conversation_id: string | null;
  text: string;
  action: SuggestionAction;
  status: 'shown' | 'accepted' | 'dismissed';
  created_at: string;
}

export interface UsageRecord {
  id: string;
  user_id: string;
  provider_id: string | null;
  model: string | null;
  conversation_id: string | null;
  execution_id: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
  estimated_cost_usd: number | null;
  duration_ms: number | null;
  status: 'success' | 'error' | 'cancelled';
  created_at: string;
}

export interface UsageDashboardSummary {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  cancelledRequests: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  knownCostUsd: number | null;
  averageDurationMs: number | null;
  agentExecutionsCount: number;
  byProvider: Array<{
    providerId: string | null;
    providerName: string;
    requests: number;
    tokens: number;
    failed: number;
    costUsd: number | null;
    avgLatencyMs: number | null;
  }>;
  byModel: Array<{
    model: string;
    requests: number;
    tokens: number;
    costUsd: number | null;
  }>;
  recentRecords: UsageRecord[];
}

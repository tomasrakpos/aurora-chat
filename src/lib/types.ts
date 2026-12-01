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

export type ProviderStatus = 'unknown' | 'operational' | 'error' | 'testing';
export type ExecutionStatus =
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

export interface ProviderRow {
  id: string;
  user_id: string;
  name: string;
  type: ProviderType;
  base_url: string | null;
  default_model: string | null;
  organization_id: string | null;
  project_id: string | null;
  custom_headers: Record<string, string>;
  description: string | null;
  is_enabled: boolean;
  status: ProviderStatus;
  last_tested_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface NormalizedUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export type StreamDelta =
  | { type: 'delta'; content: string }
  | { type: 'done'; usage?: NormalizedUsage; finishReason?: string }
  | { type: 'error'; message: string; status?: number };

export interface WorkspaceRow {
  id: string;
  name: string;
  owner_id: string;
  default_provider_id: string | null;
  default_model: string | null;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationRow {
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

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  provider_id: string | null;
  model: string | null;
  status: 'streaming' | 'complete' | 'error' | 'cancelled';
  prompt_tokens: number | null;
  completion_tokens: number | null;
  duration_ms: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AgentRow {
  id: string;
  user_id: string;
  workspace_id: string | null;
  name: string;
  description: string | null;
  avatar: { icon: string; tint: string };
  system_instructions: string;
  provider_id: string | null;
  model: string | null;
  temperature: number;
  max_tokens: number;
  tools: string[];
  knowledge: string[];
  memory_setting: 'none' | 'conversation';
  permissions: { allowWeb: boolean; allowFiles: boolean };
  status: 'active' | 'paused' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface ExecutionRow {
  id: string;
  agent_id: string;
  user_id: string;
  workspace_id: string | null;
  conversation_id: string | null;
  task: string;
  status: ExecutionStatus;
  current_step: string | null;
  progress: number;
  result: string | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface ExecutionEventRow {
  id: string;
  execution_id: string;
  seq: number;
  type: 'status' | 'plan' | 'step' | 'tool_call' | 'tool_result' | 'log' | 'error' | 'complete';
  label: string;
  detail: string | null;
  created_at: string;
}

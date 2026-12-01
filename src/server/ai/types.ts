import type { ProviderType } from '@/types/domain';

export interface NormalizedContentImage {
  mimeType: string;
  base64Data: string;
}

export interface NormalizedMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: NormalizedContentImage[];
}

export interface NormalizedUsage {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
}

export interface ProviderConnectionConfig {
  providerId: string;
  providerName: string;
  type: ProviderType;
  apiKey: string | null;
  baseUrl: string;
  apiEndpoint?: string | null;
  organizationId?: string | null;
  projectId?: string | null;
  customHeaders?: Record<string, string>;
}

export interface NormalizedCompletionRequest {
  config: ProviderConnectionConfig;
  model: string;
  messages: NormalizedMessageInput[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stream: boolean;
  signal?: AbortSignal;
}

export type NormalizedStreamChunk =
  | { type: 'delta'; text: string }
  | { type: 'usage'; usage: NormalizedUsage }
  | { type: 'finish'; finishReason?: string };

export interface NormalizedCompletionResult {
  text: string;
  usage: NormalizedUsage;
  finishReason?: string;
}

export interface DiscoveredProviderModel {
  modelId: string;
  name: string;
  description?: string | null;
  contextWindow?: number | null;
  isFree?: boolean;
  vision?: boolean;
  inputCostPer1M?: number;
  outputCostPer1M?: number;
}

export interface ProviderAdapter {
  readonly supportedTypes: readonly ProviderType[];
  streamChat(req: NormalizedCompletionRequest): AsyncGenerator<NormalizedStreamChunk, void, unknown>;
  completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult>;
  discoverModels(config: ProviderConnectionConfig, signal?: AbortSignal): Promise<DiscoveredProviderModel[]>;
  testConnection(
    config: ProviderConnectionConfig,
    testModel?: string | null,
    signal?: AbortSignal,
  ): Promise<{ ok: boolean; latencyMs: number; message: string; discoveredCount?: number }>;
}

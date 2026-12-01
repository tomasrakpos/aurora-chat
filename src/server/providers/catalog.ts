import type { ProviderType } from '@/types/domain';

export interface ProviderBlueprint {
  type: ProviderType;
  label: string;
  defaultBaseUrl: string;
  requiresApiKey: boolean;
  requiresCustomBaseUrl: boolean;
  supportsModelDiscovery: boolean;
  supportsOrgProject: boolean;
  defaultChatEndpoint: string;
  placeholderModel: string;
  seededModels: Array<{
    modelId: string;
    name: string;
    contextWindow: number;
    isFree?: boolean;
    vision?: boolean;
    inputCostPer1M?: number;
    outputCostPer1M?: number;
  }>;
}

export const PROVIDER_CATALOG: Record<ProviderType, ProviderBlueprint> = {
  openai: {
    type: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: true,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'gpt-4o',
    seededModels: [
      { modelId: 'gpt-4o', name: 'GPT-4o', contextWindow: 128000, vision: true, inputCostPer1M: 2.5, outputCostPer1M: 10 },
      { modelId: 'gpt-4o-mini', name: 'GPT-4o Mini', contextWindow: 128000, vision: true, inputCostPer1M: 0.15, outputCostPer1M: 0.6 },
      { modelId: 'o3-mini', name: 'o3-mini', contextWindow: 200000, inputCostPer1M: 1.1, outputCostPer1M: 4.4 },
    ],
  },
  anthropic: {
    type: 'anthropic',
    label: 'Anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/messages',
    placeholderModel: 'claude-sonnet-4-20250514',
    seededModels: [
      { modelId: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', contextWindow: 200000, vision: true, inputCostPer1M: 3, outputCostPer1M: 15 },
      { modelId: 'claude-3-7-sonnet-latest', name: 'Claude 3.7 Sonnet', contextWindow: 200000, vision: true, inputCostPer1M: 3, outputCostPer1M: 15 },
      { modelId: 'claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku', contextWindow: 200000, vision: true, inputCostPer1M: 0.8, outputCostPer1M: 4 },
    ],
  },
  gemini: {
    type: 'gemini',
    label: 'Google Gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/models/{model}:streamGenerateContent',
    placeholderModel: 'gemini-2.5-flash',
    seededModels: [
      { modelId: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', contextWindow: 1048576, vision: true, inputCostPer1M: 1.25, outputCostPer1M: 10 },
      { modelId: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', contextWindow: 1048576, vision: true, inputCostPer1M: 0.15, outputCostPer1M: 0.6 },
      { modelId: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', contextWindow: 1048576, vision: true, inputCostPer1M: 0.1, outputCostPer1M: 0.4 },
    ],
  },
  openrouter: {
    type: 'openrouter',
    label: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'openai/gpt-4o-mini',
    seededModels: [
      { modelId: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B (Free)', contextWindow: 131072, isFree: true },
      { modelId: 'deepseek/deepseek-chat-v3-0324:free', name: 'DeepSeek V3 (Free)', contextWindow: 131072, isFree: true },
      { modelId: 'openai/gpt-4o-mini', name: 'OpenAI GPT-4o Mini', contextWindow: 128000, vision: true, inputCostPer1M: 0.15, outputCostPer1M: 0.6 },
    ],
  },
  deepseek: {
    type: 'deepseek',
    label: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'deepseek-chat',
    seededModels: [
      { modelId: 'deepseek-chat', name: 'DeepSeek V3 Chat', contextWindow: 65536, inputCostPer1M: 0.27, outputCostPer1M: 1.1 },
      { modelId: 'deepseek-reasoner', name: 'DeepSeek R1 Reasoner', contextWindow: 65536, inputCostPer1M: 0.55, outputCostPer1M: 2.19 },
    ],
  },
  groq: {
    type: 'groq',
    label: 'Groq',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'llama-3.3-70b-versatile',
    seededModels: [
      { modelId: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile', contextWindow: 128000, inputCostPer1M: 0.59, outputCostPer1M: 0.79 },
      { modelId: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant', contextWindow: 128000, inputCostPer1M: 0.05, outputCostPer1M: 0.08 },
    ],
  },
  together: {
    type: 'together',
    label: 'Together AI',
    defaultBaseUrl: 'https://api.together.xyz/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    seededModels: [
      { modelId: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', name: 'Llama 3.3 70B Turbo', contextWindow: 131072, inputCostPer1M: 0.88, outputCostPer1M: 0.88 },
      { modelId: 'Qwen/Qwen2.5-72B-Instruct-Turbo', name: 'Qwen 2.5 72B Turbo', contextWindow: 32768, inputCostPer1M: 1.2, outputCostPer1M: 1.2 },
    ],
  },
  mistral: {
    type: 'mistral',
    label: 'Mistral AI',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    requiresApiKey: true,
    requiresCustomBaseUrl: false,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'mistral-large-latest',
    seededModels: [
      { modelId: 'mistral-large-latest', name: 'Mistral Large', contextWindow: 128000, inputCostPer1M: 2.0, outputCostPer1M: 6.0 },
      { modelId: 'mistral-small-latest', name: 'Mistral Small', contextWindow: 32000, inputCostPer1M: 0.1, outputCostPer1M: 0.3 },
    ],
  },
  ollama: {
    type: 'ollama',
    label: 'Ollama',
    defaultBaseUrl: 'https://ollama.example.com',
    requiresApiKey: false,
    requiresCustomBaseUrl: true,
    supportsModelDiscovery: true,
    supportsOrgProject: false,
    defaultChatEndpoint: '/api/chat',
    placeholderModel: 'llama3.2',
    seededModels: [
      { modelId: 'llama3.2', name: 'Llama 3.2 (Local)', contextWindow: 128000, isFree: true },
    ],
  },
  openai_compatible: {
    type: 'openai_compatible',
    label: 'OpenAI-Compatible API',
    defaultBaseUrl: 'https://api.example.com/v1',
    requiresApiKey: false,
    requiresCustomBaseUrl: true,
    supportsModelDiscovery: true,
    supportsOrgProject: true,
    defaultChatEndpoint: '/chat/completions',
    placeholderModel: 'gpt-4o-mini',
    seededModels: [],
  },
  custom: {
    type: 'custom',
    label: 'Custom HTTP Provider',
    defaultBaseUrl: 'https://api.example.com',
    requiresApiKey: false,
    requiresCustomBaseUrl: true,
    supportsModelDiscovery: false,
    supportsOrgProject: false,
    defaultChatEndpoint: '/v1/generate',
    placeholderModel: 'custom-model',
    seededModels: [],
  },
};

const KNOWN_PRICING_MAP: Record<string, { in: number; out: number }> = {
  'gpt-4o': { in: 2.5, out: 10 },
  'gpt-4o-mini': { in: 0.15, out: 0.6 },
  'o3-mini': { in: 1.1, out: 4.4 },
  'claude-sonnet-4-20250514': { in: 3, out: 15 },
  'claude-3-7-sonnet-latest': { in: 3, out: 15 },
  'claude-3-5-sonnet-latest': { in: 3, out: 15 },
  'claude-3-5-haiku-latest': { in: 0.8, out: 4 },
  'gemini-2.5-pro': { in: 1.25, out: 10 },
  'gemini-2.5-flash': { in: 0.15, out: 0.6 },
  'gemini-2.0-flash': { in: 0.1, out: 0.4 },
  'deepseek-chat': { in: 0.27, out: 1.1 },
  'deepseek-reasoner': { in: 0.55, out: 2.19 },
  'llama-3.3-70b-versatile': { in: 0.59, out: 0.79 },
  'mistral-large-latest': { in: 2.0, out: 6.0 },
};

/**
 * Computes estimated USD cost strictly when real token counts are reported AND
 * pricing metadata is known (either from model capabilities or catalog). Never fabricates.
 */
export function computeTransparentCostUsd(
  modelId: string,
  promptTokens: number | null | undefined,
  completionTokens: number | null | undefined,
  customRates?: { inputCostPer1M?: number; outputCostPer1M?: number; isFree?: boolean },
): number | null {
  if (typeof promptTokens !== 'number' || typeof completionTokens !== 'number') {
    return null;
  }
  if (customRates?.isFree || modelId.endsWith(':free')) {
    return 0;
  }
  if (
    typeof customRates?.inputCostPer1M === 'number' &&
    typeof customRates?.outputCostPer1M === 'number'
  ) {
    return Number(
      (
        (promptTokens / 1_000_000) * customRates.inputCostPer1M +
        (completionTokens / 1_000_000) * customRates.outputCostPer1M
      ).toFixed(8),
    );
  }
  const normalized = modelId.includes('/') ? modelId.split('/').pop() ?? modelId : modelId;
  const rate = KNOWN_PRICING_MAP[modelId] ?? KNOWN_PRICING_MAP[normalized];
  if (!rate) return null;
  return Number(
    ((promptTokens / 1_000_000) * rate.in + (completionTokens / 1_000_000) * rate.out).toFixed(8),
  );
}

/**
 * Static metadata for every supported provider type: defaults, discovery
 * support, auth header style and sensible starter model lists.
 * Default model lists are suggestions only — users can always enter a custom
 * model ID, and live discovery is used whenever the provider supports it.
 */
import type { ProviderType } from '@/lib/types';

export type AdapterFamily = 'openai' | 'anthropic' | 'gemini';

export interface ProviderTypeMeta {
  type: ProviderType;
  label: string;
  family: AdapterFamily;
  defaultBaseUrl: string | null;
  chatPath: string; // openai family: '/chat/completions'; anthropic: '/v1/messages'; gemini: pattern
  modelsPath: string | null;
  supportsDiscovery: boolean;
  supportsStreamOptions: boolean;
  defaultModels: string[];
  apiKeyLabel: string;
  apiKeyHint: string;
  docsUrl: string;
  requiresBaseUrl: boolean;
  allowNoKey: boolean;
  extraHeaders?: Record<string, string>;
}

export const PROVIDER_TYPES: Record<ProviderType, ProviderTypeMeta> = {
  openai: {
    type: 'openai', label: 'OpenAI', family: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'o3-mini'],
    apiKeyLabel: 'OpenAI API key', apiKeyHint: 'sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    requiresBaseUrl: false, allowNoKey: false
  },
  anthropic: {
    type: 'anthropic', label: 'Anthropic', family: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com',
    chatPath: '/v1/messages', modelsPath: '/v1/models',
    supportsDiscovery: true, supportsStreamOptions: false,
    defaultModels: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-5-haiku-20241022'],
    apiKeyLabel: 'Anthropic API key', apiKeyHint: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    requiresBaseUrl: false, allowNoKey: false
  },
  gemini: {
    type: 'gemini', label: 'Google Gemini', family: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    chatPath: '/v1beta/models/{model}:streamGenerateContent',
    modelsPath: '/v1beta/models',
    supportsDiscovery: true, supportsStreamOptions: false,
    defaultModels: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    apiKeyLabel: 'Gemini API key', apiKeyHint: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    requiresBaseUrl: false, allowNoKey: false
  },
  openrouter: {
    type: 'openrouter', label: 'OpenRouter', family: 'openai',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4', 'meta-llama/llama-3.3-70b-instruct', 'deepseek/deepseek-chat', 'google/gemini-2.5-flash'],
    apiKeyLabel: 'OpenRouter API key', apiKeyHint: 'sk-or-...',
    docsUrl: 'https://openrouter.ai/keys',
    requiresBaseUrl: false, allowNoKey: false,
    extraHeaders: { 'HTTP-Referer': 'https://aurora.workspace', 'X-Title': 'Aurora Workspace' }
  },
  deepseek: {
    type: 'deepseek', label: 'DeepSeek', family: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: ['deepseek-chat', 'deepseek-reasoner'],
    apiKeyLabel: 'DeepSeek API key', apiKeyHint: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    requiresBaseUrl: false, allowNoKey: false
  },
  groq: {
    type: 'groq', label: 'Groq', family: 'openai',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it'],
    apiKeyLabel: 'Groq API key', apiKeyHint: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
    requiresBaseUrl: false, allowNoKey: false
  },
  together: {
    type: 'together', label: 'Together AI', family: 'openai',
    defaultBaseUrl: 'https://api.together.xyz/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'mistralai/Mixtral-8x7B-Instruct-v0.1'],
    apiKeyLabel: 'Together API key', apiKeyHint: '...',
    docsUrl: 'https://api.together.xyz/settings/api-keys',
    requiresBaseUrl: false, allowNoKey: false
  },
  mistral: {
    type: 'mistral', label: 'Mistral AI', family: 'openai',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: false,
    defaultModels: ['mistral-large-latest', 'mistral-small-latest', 'codestral-latest'],
    apiKeyLabel: 'Mistral API key', apiKeyHint: '...',
    docsUrl: 'https://console.mistral.ai/api-keys/',
    requiresBaseUrl: false, allowNoKey: false
  },
  ollama: {
    type: 'ollama', label: 'Ollama (local)', family: 'openai',
    defaultBaseUrl: 'http://localhost:11434/v1',
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: false,
    defaultModels: ['llama3.2', 'qwen2.5', 'mistral'],
    apiKeyLabel: 'API key (optional)', apiKeyHint: 'Ollama usually needs no key',
    docsUrl: 'https://ollama.com/download',
    requiresBaseUrl: false, allowNoKey: true
  },
  openai_compatible: {
    type: 'openai_compatible', label: 'OpenAI-compatible', family: 'openai',
    defaultBaseUrl: null,
    chatPath: '/chat/completions', modelsPath: '/models',
    supportsDiscovery: true, supportsStreamOptions: true,
    defaultModels: [],
    apiKeyLabel: 'API key', apiKeyHint: 'Provider-issued key',
    docsUrl: 'https://platform.openai.com/docs/api-reference',
    requiresBaseUrl: true, allowNoKey: false
  },
  custom: {
    type: 'custom', label: 'Custom provider', family: 'openai',
    defaultBaseUrl: null,
    chatPath: '/chat/completions', modelsPath: null,
    supportsDiscovery: false, supportsStreamOptions: false,
    defaultModels: [],
    apiKeyLabel: 'API key', apiKeyHint: 'Provider-issued key',
    docsUrl: '',
    requiresBaseUrl: true, allowNoKey: true
  }
};

export function providerMeta(type: string): ProviderTypeMeta {
  const meta = PROVIDER_TYPES[type as ProviderType];
  if (!meta) throw new Error(`Unsupported provider type: ${type}`);
  return meta;
}

export function resolveBaseUrl(type: string, baseUrl?: string | null): string {
  const meta = providerMeta(type);
  const url = baseUrl?.trim() || meta.defaultBaseUrl;
  if (!url) throw new Error('This provider type requires a Base URL');
  return url.replace(/\/+$/, '');
}

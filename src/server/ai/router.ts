import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { AnthropicAdapter } from '@/server/ai/adapters/anthropic.adapter';
import { CustomHttpAdapter } from '@/server/ai/adapters/custom-http.adapter';
import { GeminiAdapter } from '@/server/ai/adapters/gemini.adapter';
import { OllamaAdapter } from '@/server/ai/adapters/ollama.adapter';
import { OpenAiCompatibleAdapter } from '@/server/ai/adapters/openai.adapter';
import type {
  NormalizedCompletionResult,
  NormalizedMessageInput,
  NormalizedStreamChunk,
  ProviderAdapter,
} from '@/server/ai/types';
import {
  buildProviderConnectionConfig,
  getProvider,
  updateProviderHealthStatus,
} from '@/server/providers/provider.service';
import type { ProviderType } from '@/types/domain';

const openAiAdapter = new OpenAiCompatibleAdapter();
const anthropicAdapter = new AnthropicAdapter();
const geminiAdapter = new GeminiAdapter();
const ollamaAdapter = new OllamaAdapter();
const customAdapter = new CustomHttpAdapter();

const ADAPTER_REGISTRY: Record<ProviderType, ProviderAdapter> = {
  openai: openAiAdapter,
  openrouter: openAiAdapter,
  deepseek: openAiAdapter,
  groq: openAiAdapter,
  together: openAiAdapter,
  mistral: openAiAdapter,
  openai_compatible: openAiAdapter,
  anthropic: anthropicAdapter,
  gemini: geminiAdapter,
  ollama: ollamaAdapter,
  custom: customAdapter,
};

let testAdapterOverride: ProviderAdapter | null = null;

export function setTestProviderAdapterOverride(adapter: ProviderAdapter | null): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Test adapter override is restricted to automated test runs.');
  }
  testAdapterOverride = adapter;
}

export function resolveProviderAdapter(type: ProviderType): ProviderAdapter {
  if (process.env.NODE_ENV === 'test' && testAdapterOverride) {
    return testAdapterOverride;
  }
  const adapter = ADAPTER_REGISTRY[type];
  if (!adapter) {
    throw new AppError('VALIDATION_ERROR', `Unsupported provider type: ${type}`, 400);
  }
  return adapter;
}

function isRetryableError(err: unknown): boolean {
  if (err instanceof AppError) {
    return err.code === 'PROVIDER_RATE_LIMIT' || err.status >= 502;
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') return false;
    return /ECONNRESET|ETIMEDOUT|fetch failed|socket hang up/i.test(err.message);
  }
  return false;
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

export interface RouteAiRequestParams {
  ctx: AuthenticatedContext;
  providerId: string;
  model: string;
  messages: NormalizedMessageInput[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/**
 * Universal AI Model Routing Engine (Streaming)
 * Validates provider, verifies credentials, enforces SSRF & enabled state,
 * applies bounded retry before first token, and normalizes all provider streams.
 * Never silently switches providers.
 */
export async function* routeStreamingChat(
  params: RouteAiRequestParams,
): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
  const provider = await getProvider(params.ctx, params.providerId);
  if (!provider.is_enabled) {
    throw new AppError(
      'PROVIDER_DISABLED',
      `Provider "${provider.name}" is currently disabled. Enable it in Provider Management.`,
      400,
    );
  }

  const config = await buildProviderConnectionConfig(params.ctx, provider);
  const adapter = resolveProviderAdapter(provider.type);

  const maxRetries = params.maxRetries ?? 1;
  const timeoutMs = params.timeoutMs ?? 90_000;

  let attempt = 0;
  let emittedAnyDelta = false;

  while (true) {
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const onParentAbort = () => timeoutController.abort();
    params.signal?.addEventListener('abort', onParentAbort, { once: true });

    try {
      const stream = adapter.streamChat({
        config,
        model: params.model,
        messages: params.messages,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
        topP: params.topP,
        stream: true,
        signal: timeoutController.signal,
      });

      for await (const chunk of stream) {
        if (chunk.type === 'delta') emittedAnyDelta = true;
        yield chunk;
      }

      if (provider.status !== 'operational') {
        await updateProviderHealthStatus(params.ctx, provider.id, 'operational', null);
      }
      return;
    } catch (err) {
      if (params.signal?.aborted) {
        throw err;
      }
      if (timeoutController.signal.aborted && !params.signal?.aborted) {
        throw new AppError(
          'PROVIDER_TIMEOUT',
          `Request to "${provider.name}" timed out after ${Math.round(timeoutMs / 1000)}s.`,
          504,
        );
      }
      if (!emittedAnyDelta && attempt < maxRetries && isRetryableError(err)) {
        attempt += 1;
        await sleep(600 * attempt, params.signal);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      params.signal?.removeEventListener('abort', onParentAbort);
    }
  }
}

export async function routeNonStreamingChat(
  params: RouteAiRequestParams,
): Promise<NormalizedCompletionResult> {
  const provider = await getProvider(params.ctx, params.providerId);
  if (!provider.is_enabled) {
    throw new AppError('PROVIDER_DISABLED', `Provider "${provider.name}" is disabled.`, 400);
  }

  const config = await buildProviderConnectionConfig(params.ctx, provider);
  const adapter = resolveProviderAdapter(provider.type);

  const maxRetries = params.maxRetries ?? 2;
  const timeoutMs = params.timeoutMs ?? 60_000;
  let attempt = 0;

  while (true) {
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const onParentAbort = () => timeoutController.abort();
    params.signal?.addEventListener('abort', onParentAbort, { once: true });

    try {
      const result = await adapter.completeChat({
        config,
        model: params.model,
        messages: params.messages,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
        topP: params.topP,
        stream: false,
        signal: timeoutController.signal,
      });
      if (provider.status !== 'operational') {
        await updateProviderHealthStatus(params.ctx, provider.id, 'operational', null);
      }
      return result;
    } catch (err) {
      if (params.signal?.aborted) throw err;
      if (timeoutController.signal.aborted) {
        throw new AppError('PROVIDER_TIMEOUT', `Request to "${provider.name}" timed out.`, 504);
      }
      if (attempt < maxRetries && isRetryableError(err)) {
        attempt += 1;
        await sleep(600 * attempt, params.signal);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      params.signal?.removeEventListener('abort', onParentAbort);
    }
  }
}

import { AppError } from '@/server/errors/app-error';
import type {
  DiscoveredProviderModel,
  NormalizedCompletionRequest,
  NormalizedCompletionResult,
  NormalizedStreamChunk,
  ProviderAdapter,
  ProviderConnectionConfig,
} from '@/server/ai/types';
import {
  joinEndpoint,
  mapUpstreamHttpError,
  parseNdjsonStream,
  sanitizeCustomHeaders,
} from './sse-parser';

function buildOllamaHeaders(config: ProviderConnectionConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...sanitizeCustomHeaders(config.customHeaders),
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }
  return headers;
}

export class OllamaAdapter implements ProviderAdapter {
  public readonly supportedTypes = ['ollama'] as const;

  public async *streamChat(
    req: NormalizedCompletionRequest,
  ): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
    const endpoint = req.config.apiEndpoint?.trim() || '/api/chat';
    const url = joinEndpoint(req.config.baseUrl, endpoint);

    const res = await fetch(url, {
      method: 'POST',
      headers: buildOllamaHeaders(req.config),
      body: JSON.stringify({
        model: req.model,
        stream: true,
        messages: req.messages.map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.images && m.images.length > 0
            ? { images: m.images.map((i) => i.base64Data) }
            : {}),
        })),
        options: {
          ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
          ...(req.maxTokens !== undefined ? { num_predict: req.maxTokens } : {}),
        },
      }),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }
    if (!res.body) {
      throw new AppError('PROVIDER_ERROR', 'Empty stream from Ollama.', 502);
    }

    for await (const line of parseNdjsonStream(res.body, req.signal)) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(line) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (parsed.error) {
        throw new AppError('PROVIDER_ERROR', String(parsed.error), 502);
      }

      const msg = (parsed.message as Record<string, unknown>) ?? {};
      if (typeof msg.content === 'string' && msg.content.length > 0) {
        yield { type: 'delta', text: msg.content };
      }

      if (parsed.done) {
        const promptTokens =
          typeof parsed.prompt_eval_count === 'number' ? parsed.prompt_eval_count : null;
        const completionTokens =
          typeof parsed.eval_count === 'number' ? parsed.eval_count : null;
        if (promptTokens !== null || completionTokens !== null) {
          yield {
            type: 'usage',
            usage: {
              promptTokens,
              completionTokens,
              totalTokens: (promptTokens ?? 0) + (completionTokens ?? 0),
            },
          };
        }
        yield { type: 'finish', finishReason: 'stop' };
        return;
      }
    }
  }

  public async completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult> {
    const endpoint = req.config.apiEndpoint?.trim() || '/api/chat';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildOllamaHeaders(req.config),
      body: JSON.stringify({
        model: req.model,
        stream: false,
        messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      }),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const msg = (json.message as Record<string, unknown>) ?? {};
    const promptTokens =
      typeof json.prompt_eval_count === 'number' ? json.prompt_eval_count : null;
    const completionTokens = typeof json.eval_count === 'number' ? json.eval_count : null;

    return {
      text: String(msg.content ?? ''),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens:
          promptTokens !== null || completionTokens !== null
            ? (promptTokens ?? 0) + (completionTokens ?? 0)
            : null,
      },
      finishReason: 'stop',
    };
  }

  public async discoverModels(
    config: ProviderConnectionConfig,
    signal?: AbortSignal,
  ): Promise<DiscoveredProviderModel[]> {
    const url = joinEndpoint(config.baseUrl, '/api/tags');
    const res = await fetch(url, {
      method: 'GET',
      headers: buildOllamaHeaders(config),
      signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const list = Array.isArray(json.models) ? (json.models as Array<Record<string, unknown>>) : [];
    return list
      .filter((m) => Boolean(m.name))
      .map((m) => ({
        modelId: String(m.name),
        name: String(m.name),
        isFree: true,
      }));
  }

  public async testConnection(
    config: ProviderConnectionConfig,
    _testModel?: string | null,
    signal?: AbortSignal,
  ) {
    const start = Date.now();
    const models = await this.discoverModels(config, signal);
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: `Ollama server reachable (${models.length} models installed).`,
      discoveredCount: models.length,
    };
  }
}

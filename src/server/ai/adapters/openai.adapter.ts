import { AppError } from '@/server/errors/app-error';
import type {
  DiscoveredProviderModel,
  NormalizedCompletionRequest,
  NormalizedCompletionResult,
  NormalizedStreamChunk,
  NormalizedUsage,
  ProviderAdapter,
  ProviderConnectionConfig,
} from '@/server/ai/types';
import {
  joinEndpoint,
  mapUpstreamHttpError,
  parseSseStream,
  sanitizeCustomHeaders,
} from './sse-parser';

function buildHeaders(config: ProviderConnectionConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...sanitizeCustomHeaders(config.customHeaders),
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }
  if (config.organizationId) {
    headers['OpenAI-Organization'] = config.organizationId;
  }
  if (config.projectId) {
    headers['OpenAI-Project'] = config.projectId;
  }
  if (config.type === 'openrouter') {
    headers['HTTP-Referer'] = headers['HTTP-Referer'] ?? 'https://aurora-workspace.vercel.app';
    headers['X-Title'] = headers['X-Title'] ?? 'Aurora AI Agent Workspace';
  }
  return headers;
}

function formatOpenAiMessages(messages: NormalizedCompletionRequest['messages']) {
  return messages.map((m) => {
    if (m.images && m.images.length > 0 && m.role === 'user') {
      return {
        role: m.role,
        content: [
          { type: 'text', text: m.content },
          ...m.images.map((img) => ({
            type: 'image_url',
            image_url: { url: `data:${img.mimeType};base64,${img.base64Data}` },
          })),
        ],
      };
    }
    return {
      role: m.role,
      content: m.content,
    };
  });
}

export class OpenAiCompatibleAdapter implements ProviderAdapter {
  public readonly supportedTypes = [
    'openai',
    'openrouter',
    'deepseek',
    'groq',
    'together',
    'mistral',
    'openai_compatible',
  ] as const;

  public async *streamChat(
    req: NormalizedCompletionRequest,
  ): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
    const endpoint = req.config.apiEndpoint?.trim() || '/chat/completions';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const headers = buildHeaders(req.config);

    const includeStreamOptions =
      req.config.type === 'openai' ||
      req.config.type === 'openrouter' ||
      req.config.type === 'deepseek';

    const buildBody = (withStreamUsage: boolean) =>
      JSON.stringify({
        model: req.model,
        messages: formatOpenAiMessages(req.messages),
        stream: true,
        ...(withStreamUsage ? { stream_options: { include_usage: true } } : {}),
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
        ...(req.topP !== undefined ? { top_p: req.topP } : {}),
      });

    let res = await fetch(url, {
      method: 'POST',
      headers,
      body: buildBody(includeStreamOptions),
      signal: req.signal,
    });

    if (!res.ok && res.status === 400 && includeStreamOptions) {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: buildBody(false),
        signal: req.signal,
      });
    }

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }
    if (!res.body) {
      throw new AppError('PROVIDER_ERROR', 'Empty response stream from provider.', 502);
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
      const json = (await res.json()) as Record<string, unknown>;
      const choices = (json.choices as Array<Record<string, unknown>>) ?? [];
      const msg = (choices[0]?.message as Record<string, unknown>) ?? {};
      const content = String(msg.content ?? '');
      if (content) yield { type: 'delta', text: content };
      const usageRaw = json.usage as Record<string, number> | undefined;
      if (usageRaw) {
        yield {
          type: 'usage',
          usage: {
            promptTokens: usageRaw.prompt_tokens ?? null,
            completionTokens: usageRaw.completion_tokens ?? null,
            totalTokens: usageRaw.total_tokens ?? null,
          },
        };
      }
      yield { type: 'finish', finishReason: String(choices[0]?.finish_reason ?? 'stop') };
      return;
    }

    for await (const evt of parseSseStream(res.body, req.signal)) {
      if (evt.data === '[DONE]') {
        yield { type: 'finish', finishReason: 'stop' };
        return;
      }
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(evt.data) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (parsed.error) {
        const errObj = parsed.error as Record<string, unknown>;
        throw new AppError(
          'PROVIDER_ERROR',
          String(errObj.message ?? 'Provider stream error'),
          502,
        );
      }

      const choices = (parsed.choices as Array<Record<string, unknown>>) ?? [];
      const first = choices[0];
      if (first) {
        const delta = (first.delta as Record<string, unknown>) ?? {};
        const deltaText =
          typeof delta.content === 'string'
            ? delta.content
            : typeof delta.reasoning_content === 'string' && !delta.content
              ? ''
              : '';
        if (deltaText) {
          yield { type: 'delta', text: deltaText };
        }
      }

      const usage = parsed.usage as Record<string, number> | undefined;
      if (usage && (typeof usage.prompt_tokens === 'number' || typeof usage.completion_tokens === 'number')) {
        yield {
          type: 'usage',
          usage: {
            promptTokens: usage.prompt_tokens ?? null,
            completionTokens: usage.completion_tokens ?? null,
            totalTokens:
              usage.total_tokens ??
              ((usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0)),
          },
        };
      }
    }
  }

  public async completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult> {
    const endpoint = req.config.apiEndpoint?.trim() || '/chat/completions';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(req.config),
      body: JSON.stringify({
        model: req.model,
        messages: formatOpenAiMessages(req.messages),
        stream: false,
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
      }),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const choices = (json.choices as Array<Record<string, unknown>>) ?? [];
    const msg = (choices[0]?.message as Record<string, unknown>) ?? {};
    const usageRaw = json.usage as Record<string, number> | undefined;

    const usage: NormalizedUsage = {
      promptTokens: usageRaw?.prompt_tokens ?? null,
      completionTokens: usageRaw?.completion_tokens ?? null,
      totalTokens: usageRaw?.total_tokens ?? null,
    };

    return {
      text: String(msg.content ?? ''),
      usage,
      finishReason: String(choices[0]?.finish_reason ?? 'stop'),
    };
  }

  public async discoverModels(
    config: ProviderConnectionConfig,
    signal?: AbortSignal,
  ): Promise<DiscoveredProviderModel[]> {
    const url = joinEndpoint(config.baseUrl, '/models');
    const res = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(config),
      signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const rawList = Array.isArray(json.data)
      ? (json.data as Array<Record<string, unknown>>)
      : Array.isArray(json)
        ? (json as Array<Record<string, unknown>>)
        : [];

    const models: DiscoveredProviderModel[] = [];
    for (const item of rawList) {
      const id = String(item.id ?? '').trim();
      if (!id) continue;
      const pricing = item.pricing as Record<string, string | number> | undefined;
      const promptPrice = pricing?.prompt !== undefined ? Number(pricing.prompt) : undefined;
      const completionPrice =
        pricing?.completion !== undefined ? Number(pricing.completion) : undefined;
      const isFree =
        id.endsWith(':free') ||
        (promptPrice !== undefined &&
          completionPrice !== undefined &&
          promptPrice === 0 &&
          completionPrice === 0);

      models.push({
        modelId: id,
        name: item.name ? String(item.name) : id,
        description: item.description ? String(item.description).slice(0, 300) : null,
        contextWindow:
          typeof item.context_length === 'number'
            ? item.context_length
            : typeof item.context_window === 'number'
              ? item.context_window
              : null,
        isFree,
        inputCostPer1M:
          promptPrice !== undefined && !Number.isNaN(promptPrice)
            ? Number((promptPrice * 1_000_000).toFixed(4))
            : undefined,
        outputCostPer1M:
          completionPrice !== undefined && !Number.isNaN(completionPrice)
            ? Number((completionPrice * 1_000_000).toFixed(4))
            : undefined,
      });
    }

    return models.slice(0, 300);
  }

  public async testConnection(
    config: ProviderConnectionConfig,
    testModel?: string | null,
    signal?: AbortSignal,
  ) {
    const start = Date.now();
    try {
      const models = await this.discoverModels(config, signal);
      return {
        ok: true,
        latencyMs: Date.now() - start,
        message: `Connected successfully (${models.length} models available).`,
        discoveredCount: models.length,
      };
    } catch (err) {
      if (err instanceof AppError && err.code === 'PROVIDER_AUTH_ERROR') {
        throw err;
      }
      if (testModel) {
        await this.completeChat({
          config,
          model: testModel,
          messages: [{ role: 'user', content: 'Reply with OK' }],
          maxTokens: 5,
          stream: false,
          signal,
        });
        return {
          ok: true,
          latencyMs: Date.now() - start,
          message: `Connected via chat completion (${testModel}).`,
        };
      }
      throw err;
    }
  }
}

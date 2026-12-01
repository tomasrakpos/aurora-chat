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
  parseSseStream,
  sanitizeCustomHeaders,
} from './sse-parser';

function buildAnthropicHeaders(config: ProviderConnectionConfig): Record<string, string> {
  if (!config.apiKey) {
    throw new AppError('PROVIDER_NOT_CONFIGURED', 'Anthropic API key is required.', 400);
  }
  return {
    'Content-Type': 'application/json',
    'x-api-key': config.apiKey,
    'anthropic-version': '2023-06-01',
    ...sanitizeCustomHeaders(config.customHeaders),
  };
}

function buildAnthropicPayload(req: NormalizedCompletionRequest, stream: boolean) {
  const systemParts: string[] = [];
  const rawTurns: Array<{ role: 'user' | 'assistant'; content: unknown[] }> = [];

  for (const m of req.messages) {
    if (m.role === 'system') {
      if (m.content.trim()) systemParts.push(m.content.trim());
      continue;
    }
    const blocks: unknown[] = [];
    if (m.images && m.images.length > 0 && m.role === 'user') {
      for (const img of m.images) {
        blocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mimeType,
            data: img.base64Data,
          },
        });
      }
    }
    blocks.push({ type: 'text', text: m.content || ' ' });

    const prev = rawTurns[rawTurns.length - 1];
    if (prev && prev.role === m.role) {
      prev.content.push(...blocks);
    } else {
      rawTurns.push({ role: m.role, content: blocks });
    }
  }

  if (rawTurns.length === 0 || rawTurns[0]?.role !== 'user') {
    rawTurns.unshift({ role: 'user', content: [{ type: 'text', text: 'Hello' }] });
  }

  return {
    model: req.model,
    max_tokens: req.maxTokens ?? 2048,
    messages: rawTurns,
    stream,
    ...(systemParts.length > 0 ? { system: systemParts.join('\n\n') } : {}),
    ...(req.temperature !== undefined ? { temperature: Math.min(req.temperature, 1) } : {}),
    ...(req.topP !== undefined ? { top_p: req.topP } : {}),
  };
}

export class AnthropicAdapter implements ProviderAdapter {
  public readonly supportedTypes = ['anthropic'] as const;

  public async *streamChat(
    req: NormalizedCompletionRequest,
  ): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
    const endpoint = req.config.apiEndpoint?.trim() || '/messages';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildAnthropicHeaders(req.config),
      body: JSON.stringify(buildAnthropicPayload(req, true)),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }
    if (!res.body) {
      throw new AppError('PROVIDER_ERROR', 'Empty stream from Anthropic.', 502);
    }

    let inputTokens: number | null = null;
    let outputTokens: number | null = null;

    for await (const evt of parseSseStream(res.body, req.signal)) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(evt.data) as Record<string, unknown>;
      } catch {
        continue;
      }

      const type = String(parsed.type ?? evt.event ?? '');
      if (type === 'error') {
        const err = (parsed.error as Record<string, unknown>) ?? {};
        throw new AppError(
          'PROVIDER_ERROR',
          String(err.message ?? 'Anthropic stream error'),
          502,
        );
      }

      if (type === 'message_start') {
        const message = (parsed.message as Record<string, unknown>) ?? {};
        const usage = (message.usage as Record<string, number>) ?? {};
        if (typeof usage.input_tokens === 'number') {
          inputTokens = usage.input_tokens;
        }
      } else if (type === 'content_block_delta') {
        const delta = (parsed.delta as Record<string, unknown>) ?? {};
        if (delta.type === 'text_delta' && typeof delta.text === 'string') {
          yield { type: 'delta', text: delta.text };
        }
      } else if (type === 'message_delta') {
        const usage = (parsed.usage as Record<string, number>) ?? {};
        if (typeof usage.output_tokens === 'number') {
          outputTokens = usage.output_tokens;
        }
      } else if (type === 'message_stop') {
        if (inputTokens !== null || outputTokens !== null) {
          yield {
            type: 'usage',
            usage: {
              promptTokens: inputTokens,
              completionTokens: outputTokens,
              totalTokens: (inputTokens ?? 0) + (outputTokens ?? 0),
            },
          };
        }
        yield { type: 'finish', finishReason: 'stop' };
        return;
      }
    }
  }

  public async completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult> {
    const endpoint = req.config.apiEndpoint?.trim() || '/messages';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildAnthropicHeaders(req.config),
      body: JSON.stringify(buildAnthropicPayload(req, false)),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const blocks = (json.content as Array<Record<string, unknown>>) ?? [];
    const text = blocks
      .filter((b) => b.type === 'text')
      .map((b) => String(b.text ?? ''))
      .join('');
    const usage = (json.usage as Record<string, number>) ?? {};
    const promptTokens = usage.input_tokens ?? null;
    const completionTokens = usage.output_tokens ?? null;

    return {
      text,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens:
          promptTokens !== null || completionTokens !== null
            ? (promptTokens ?? 0) + (completionTokens ?? 0)
            : null,
      },
      finishReason: String(json.stop_reason ?? 'stop'),
    };
  }

  public async discoverModels(
    config: ProviderConnectionConfig,
    signal?: AbortSignal,
  ): Promise<DiscoveredProviderModel[]> {
    const url = joinEndpoint(config.baseUrl, '/models');
    const res = await fetch(url, {
      method: 'GET',
      headers: buildAnthropicHeaders(config),
      signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const list = Array.isArray(json.data) ? (json.data as Array<Record<string, unknown>>) : [];
    return list
      .filter((m) => Boolean(m.id))
      .map((m) => ({
        modelId: String(m.id),
        name: m.display_name ? String(m.display_name) : String(m.id),
        contextWindow: 200000,
        vision: true,
      }));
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
        message: `Anthropic API verified (${models.length} models listed).`,
        discoveredCount: models.length,
      };
    } catch (err) {
      if (err instanceof AppError && err.code === 'PROVIDER_AUTH_ERROR') {
        throw err;
      }
      await this.completeChat({
        config,
        model: testModel || 'claude-3-5-haiku-latest',
        messages: [{ role: 'user', content: 'Ping' }],
        maxTokens: 4,
        stream: false,
        signal,
      });
      return {
        ok: true,
        latencyMs: Date.now() - start,
        message: 'Anthropic Messages endpoint verified.',
      };
    }
  }
}

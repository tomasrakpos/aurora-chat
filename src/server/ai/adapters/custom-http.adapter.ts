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

function buildCustomHeaders(config: ProviderConnectionConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...sanitizeCustomHeaders(config.customHeaders),
  };
  if (config.apiKey && !headers.Authorization && !headers['x-api-key']) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }
  return headers;
}

function extractTextFromCustomPayload(payload: Record<string, unknown>): string {
  if (typeof payload.content === 'string') return payload.content;
  if (typeof payload.text === 'string') return payload.text;
  if (typeof payload.output === 'string') return payload.output;
  if (typeof payload.response === 'string') return payload.response;
  if (typeof payload.result === 'string') return payload.result;

  const choices = payload.choices as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(choices) && choices[0]) {
    const delta = choices[0].delta as Record<string, unknown> | undefined;
    if (delta && typeof delta.content === 'string') return delta.content;
    const msg = choices[0].message as Record<string, unknown> | undefined;
    if (msg && typeof msg.content === 'string') return msg.content;
    if (typeof choices[0].text === 'string') return choices[0].text;
  }
  return '';
}

export class CustomHttpAdapter implements ProviderAdapter {
  public readonly supportedTypes = ['custom'] as const;

  public async *streamChat(
    req: NormalizedCompletionRequest,
  ): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
    const endpoint = req.config.apiEndpoint?.trim() || '/v1/generate';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildCustomHeaders(req.config),
      body: JSON.stringify({
        model: req.model,
        messages: req.messages,
        stream: true,
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
      }),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }
    if (!res.body) {
      throw new AppError('PROVIDER_ERROR', 'Empty response from custom HTTP provider.', 502);
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('text/event-stream')) {
      for await (const evt of parseSseStream(res.body, req.signal)) {
        if (evt.data === '[DONE]') break;
        try {
          const parsed = JSON.parse(evt.data) as Record<string, unknown>;
          const chunk = extractTextFromCustomPayload(parsed);
          if (chunk) yield { type: 'delta', text: chunk };
        } catch {
          if (evt.data) yield { type: 'delta', text: evt.data };
        }
      }
      yield { type: 'finish', finishReason: 'stop' };
      return;
    }

    const json = (await res.json()) as Record<string, unknown>;
    const text = extractTextFromCustomPayload(json);
    if (text) yield { type: 'delta', text };
    const usage = json.usage as Record<string, number> | undefined;
    if (usage) {
      yield {
        type: 'usage',
        usage: {
          promptTokens: usage.prompt_tokens ?? null,
          completionTokens: usage.completion_tokens ?? null,
          totalTokens: usage.total_tokens ?? null,
        },
      };
    }
    yield { type: 'finish', finishReason: 'stop' };
  }

  public async completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult> {
    const endpoint = req.config.apiEndpoint?.trim() || '/v1/generate';
    const url = joinEndpoint(req.config.baseUrl, endpoint);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildCustomHeaders(req.config),
      body: JSON.stringify({
        model: req.model,
        messages: req.messages,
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
    const usage = json.usage as Record<string, number> | undefined;

    return {
      text: extractTextFromCustomPayload(json),
      usage: {
        promptTokens: usage?.prompt_tokens ?? null,
        completionTokens: usage?.completion_tokens ?? null,
        totalTokens: usage?.total_tokens ?? null,
      },
      finishReason: 'stop',
    };
  }

  public async discoverModels(): Promise<DiscoveredProviderModel[]> {
    return [];
  }

  public async testConnection(
    config: ProviderConnectionConfig,
    testModel?: string | null,
    signal?: AbortSignal,
  ) {
    const start = Date.now();
    await this.completeChat({
      config,
      model: testModel || 'default',
      messages: [{ role: 'user', content: 'Ping' }],
      maxTokens: 8,
      stream: false,
      signal,
    });
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: 'Custom HTTP endpoint responded successfully.',
    };
  }
}

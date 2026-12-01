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

function buildGeminiHeaders(config: ProviderConnectionConfig): Record<string, string> {
  if (!config.apiKey) {
    throw new AppError('PROVIDER_NOT_CONFIGURED', 'Google Gemini API key is required.', 400);
  }
  return {
    'Content-Type': 'application/json',
    'x-goog-api-key': config.apiKey,
    ...sanitizeCustomHeaders(config.customHeaders),
  };
}

function normalizeGeminiModelPath(model: string): string {
  return model.startsWith('models/') ? model : `models/${model}`;
}

function buildGeminiPayload(req: NormalizedCompletionRequest) {
  const systemTexts: string[] = [];
  const contents: Array<{ role: 'user' | 'model'; parts: unknown[] }> = [];

  for (const m of req.messages) {
    if (m.role === 'system') {
      if (m.content.trim()) systemTexts.push(m.content.trim());
      continue;
    }
    const role = m.role === 'assistant' ? 'model' : 'user';
    const parts: unknown[] = [];
    if (m.images && m.images.length > 0 && role === 'user') {
      for (const img of m.images) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64Data,
          },
        });
      }
    }
    parts.push({ text: m.content || ' ' });
    contents.push({ role, parts });
  }

  return {
    ...(systemTexts.length > 0
      ? { systemInstruction: { parts: [{ text: systemTexts.join('\n\n') }] } }
      : {}),
    contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
    generationConfig: {
      ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
      ...(req.maxTokens !== undefined ? { maxOutputTokens: req.maxTokens } : {}),
      ...(req.topP !== undefined ? { topP: req.topP } : {}),
    },
  };
}

export class GeminiAdapter implements ProviderAdapter {
  public readonly supportedTypes = ['gemini'] as const;

  public async *streamChat(
    req: NormalizedCompletionRequest,
  ): AsyncGenerator<NormalizedStreamChunk, void, unknown> {
    const modelPath = normalizeGeminiModelPath(req.model);
    const url = joinEndpoint(req.config.baseUrl, `/${modelPath}:streamGenerateContent?alt=sse`);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(req.config),
      body: JSON.stringify(buildGeminiPayload(req)),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }
    if (!res.body) {
      throw new AppError('PROVIDER_ERROR', 'Empty stream from Google Gemini.', 502);
    }

    for await (const evt of parseSseStream(res.body, req.signal)) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(evt.data) as Record<string, unknown>;
      } catch {
        continue;
      }

      const candidates = (parsed.candidates as Array<Record<string, unknown>>) ?? [];
      const content = (candidates[0]?.content as Record<string, unknown>) ?? {};
      const parts = (content.parts as Array<Record<string, unknown>>) ?? [];
      for (const part of parts) {
        if (typeof part.text === 'string' && part.text.length > 0) {
          yield { type: 'delta', text: part.text };
        }
      }

      const meta = parsed.usageMetadata as Record<string, number> | undefined;
      if (meta) {
        yield {
          type: 'usage',
          usage: {
            promptTokens: meta.promptTokenCount ?? null,
            completionTokens: meta.candidatesTokenCount ?? null,
            totalTokens: meta.totalTokenCount ?? null,
          },
        };
      }
    }

    yield { type: 'finish', finishReason: 'stop' };
  }

  public async completeChat(req: NormalizedCompletionRequest): Promise<NormalizedCompletionResult> {
    const modelPath = normalizeGeminiModelPath(req.model);
    const url = joinEndpoint(req.config.baseUrl, `/${modelPath}:generateContent`);
    const res = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(req.config),
      body: JSON.stringify(buildGeminiPayload(req)),
      signal: req.signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, req.config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const candidates = (json.candidates as Array<Record<string, unknown>>) ?? [];
    const content = (candidates[0]?.content as Record<string, unknown>) ?? {};
    const parts = (content.parts as Array<Record<string, unknown>>) ?? [];
    const text = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
    const meta = json.usageMetadata as Record<string, number> | undefined;

    return {
      text,
      usage: {
        promptTokens: meta?.promptTokenCount ?? null,
        completionTokens: meta?.candidatesTokenCount ?? null,
        totalTokens: meta?.totalTokenCount ?? null,
      },
      finishReason: 'stop',
    };
  }

  public async discoverModels(
    config: ProviderConnectionConfig,
    signal?: AbortSignal,
  ): Promise<DiscoveredProviderModel[]> {
    const url = joinEndpoint(config.baseUrl, '/models');
    const res = await fetch(url, {
      method: 'GET',
      headers: buildGeminiHeaders(config),
      signal,
    });

    if (!res.ok) {
      throw await mapUpstreamHttpError(res, config.providerName);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const list = Array.isArray(json.models) ? (json.models as Array<Record<string, unknown>>) : [];
    return list
      .filter((m) => {
        const methods = (m.supportedGenerationMethods as string[]) ?? [];
        return methods.includes('generateContent');
      })
      .map((m) => {
        const rawName = String(m.name ?? '').replace(/^models\//, '');
        return {
          modelId: rawName,
          name: m.displayName ? String(m.displayName) : rawName,
          description: m.description ? String(m.description).slice(0, 300) : null,
          contextWindow: typeof m.inputTokenLimit === 'number' ? m.inputTokenLimit : null,
          vision: true,
        };
      });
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
      message: `Google Gemini connected (${models.length} generative models discovered).`,
      discoveredCount: models.length,
    };
  }
}

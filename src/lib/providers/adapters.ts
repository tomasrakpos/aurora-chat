/**
 * Provider adapters: build vendor-specific HTTP requests and normalize the
 * vendor-specific responses/streams into one internal shape.
 */
import type { ChatMessage, NormalizedUsage, StreamDelta } from '@/lib/types';
import { providerMeta, resolveBaseUrl } from './registry';

export interface ResolvedProvider {
  type: string;
  base_url: string | null;
  organization_id?: string | null;
  project_id?: string | null;
  custom_headers?: Record<string, string>;
}

export interface AdapterChatParams {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  stream: boolean;
}

export interface AdapterRequest {
  url: string;
  method: 'POST';
  headers: Record<string, string>;
  body: string;
  family: 'openai' | 'anthropic' | 'gemini';
}

const OPENAI_OK_HEADERS: Record<string, string> = {};

export function buildChatRequest(
  provider: ResolvedProvider,
  apiKey: string | null,
  params: AdapterChatParams
): AdapterRequest {
  const meta = providerMeta(provider.type);
  const base = resolveBaseUrl(provider.type, provider.base_url);
  const customHeaders = sanitizeCustomHeaders(provider.custom_headers);
  const model = params.model;

  if (meta.family === 'openai') {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...OPENAI_OK_HEADERS,
      ...(meta.extraHeaders ?? {}),
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
    };
    if (provider.organization_id) headers['OpenAI-Organization'] = provider.organization_id;
    if (provider.project_id && provider.type === 'openai') headers['OpenAI-Project'] = provider.project_id;

    const bodyObj: Record<string, unknown> = {
      model,
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      stream: params.stream
    };
    if (params.temperature !== undefined) bodyObj.temperature = params.temperature;
    if (params.maxTokens !== undefined) bodyObj.max_tokens = params.maxTokens;
    if (params.stream && meta.supportsStreamOptions) bodyObj.stream_options = { include_usage: true };

    return {
      url: `${base}${meta.chatPath}`,
      method: 'POST',
      headers: { ...headers, ...customHeaders },
      body: JSON.stringify(bodyObj),
      family: 'openai'
    };
  }

  if (meta.family === 'anthropic') {
    const system = params.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const nonSystem = params.messages.filter((m) => m.role !== 'system').map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }));
    const bodyObj: Record<string, unknown> = {
      model,
      max_tokens: params.maxTokens ?? 2048,
      messages: nonSystem,
      stream: params.stream
    };
    if (system) bodyObj.system = system;
    if (params.temperature !== undefined) bodyObj.temperature = params.temperature;

    return {
      url: `${base}${meta.chatPath}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
        'anthropic-version': '2023-06-01',
        ...customHeaders
      },
      body: JSON.stringify(bodyObj),
      family: 'anthropic'
    };
  }

  // gemini
  const systemText = params.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = params.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));
  const bodyObj: Record<string, unknown> = {
    contents,
    generationConfig: {
      ...(params.temperature !== undefined ? { temperature: params.temperature } : {}),
      ...(params.maxTokens !== undefined ? { maxOutputTokens: params.maxTokens } : {})
    }
  };
  if (systemText) bodyObj.system_instruction = { parts: [{ text: systemText }] };

  const action = params.stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
  return {
    url: `${base}/v1beta/models/${encodeURIComponent(model)}:${action}`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey ?? '',
      ...customHeaders
    },
    body: JSON.stringify(bodyObj),
    family: 'gemini'
  };
}

export function buildModelsRequest(provider: ResolvedProvider, apiKey: string | null): { url: string; headers: Record<string, string> } | null {
  const meta = providerMeta(provider.type);
  if (!meta.modelsPath) return null;
  const base = resolveBaseUrl(provider.type, provider.base_url);
  const customHeaders = sanitizeCustomHeaders(provider.custom_headers);

  if (meta.family === 'anthropic') {
    return {
      url: `${base}${meta.modelsPath}`,
      headers: { 'x-api-key': apiKey ?? '', 'anthropic-version': '2023-06-01', ...customHeaders }
    };
  }
  if (meta.family === 'gemini') {
    return {
      url: `${base}${meta.modelsPath}`,
      headers: { 'x-goog-api-key': apiKey ?? '', ...customHeaders }
    };
  }
  return {
    url: `${base}${meta.modelsPath}`,
    headers: {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(meta.extraHeaders ?? {}),
      ...customHeaders
    }
  };
}

export interface DiscoveredModel {
  id: string;
  isFree: boolean;
  /** Raw pricing strings exactly as the provider reports them (e.g. OpenRouter), if present. */
  pricing: { prompt: string; completion: string } | null;
  /** Where the free/paid verdict came from — useful for tooltips and debugging. */
  source: 'pricing' | 'heuristic' | 'local';
}

/** Heuristic: ids carrying an explicit "free" segment (OpenRouter ":free" variants, "-free", "/free" …). */
export function classifyModelIdAsFree(modelId: string): boolean {
  return /(^|[^a-z0-9])free($|[^a-z0-9])/i.test(modelId);
}

/** True only when the provider reports BOTH prompt and completion prices as exactly zero. */
function pricingSaysFree(pricing: unknown): boolean {
  const p = pricing as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return false;
  const toNum = (v: unknown): number | null => {
    if (v === null || v === undefined) return null;
    const n = Number.parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  };
  const prompt = toNum(p.prompt);
  const completion = toNum(p.completion);
  if (prompt === null || completion === null) return false;
  return prompt === 0 && completion === 0;
}

const toPricingStrings = (pricing: unknown): { prompt: string; completion: string } | null => {
  const p = pricing as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return null;
  if (p.prompt === undefined && p.completion === undefined) return null;
  return { prompt: String(p.prompt ?? ''), completion: String(p.completion ?? '') };
};

/**
 * Normalize a discovery response into classified models.
 * Verdict order: explicit provider pricing (authoritative) → provider type
 * (self-hosted Ollama is genuinely $0) → id heuristics ("…:free") → paid.
 * Unknown stays paid: we never claim a model is free without evidence.
 */
export function parseDiscoveredModels(
  family: 'openai' | 'anthropic' | 'gemini',
  json: unknown,
  providerType?: string
): DiscoveredModel[] {
  const obj = json as Record<string, unknown> | null;
  const entries: Array<{ id?: string; pricing?: unknown }> =
    family === 'gemini'
      ? ((obj?.models as Array<{ name?: string }>) ?? []).map((m) => ({ id: m.name?.replace(/^models\//, '') }))
      : ((obj?.data as Array<{ id?: string; pricing?: unknown }>) ?? []);

  const out: DiscoveredModel[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const id = entry.id?.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const pricing = toPricingStrings(entry.pricing);
    let isFree: boolean;
    let source: DiscoveredModel['source'];
    if (pricing) {
      isFree = pricingSaysFree(pricing);
      source = 'pricing';
    } else if (providerType === 'ollama') {
      isFree = true;
      source = 'local';
    } else {
      isFree = classifyModelIdAsFree(id);
      source = 'heuristic';
    }
    out.push({ id, isFree, pricing, source });
  }
  return out;
}

/** Normalize the model-list response of each family into a list of model ids. */
export function parseModelsResponse(family: 'openai' | 'anthropic' | 'gemini', json: unknown): string[] {
  return parseDiscoveredModels(family, json).map((m) => m.id);
}

export interface ParsedCompletion {
  text: string;
  usage?: NormalizedUsage;
  finishReason?: string;
}

/** Parse a non-streaming JSON completion body. */
export function parseCompletionJson(family: 'openai' | 'anthropic' | 'gemini', json: unknown): ParsedCompletion {
  const obj = (json ?? {}) as Record<string, any>;

  if (family === 'openai') {
    const choice = obj.choices?.[0];
    const text = choice?.message?.content ?? '';
    const u = obj.usage;
    return {
      text,
      finishReason: choice?.finish_reason ?? undefined,
      usage: u
        ? {
            promptTokens: u.prompt_tokens,
            completionTokens: u.completion_tokens,
            totalTokens: u.total_tokens ?? (u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0)
          }
        : undefined
    };
  }

  if (family === 'anthropic') {
    const parts: Array<{ type?: string; text?: string }> = obj.content ?? [];
    const text = parts.filter((p) => p.type === 'text' && p.text).map((p) => p.text).join('');
    const u = obj.usage;
    return {
      text,
      finishReason: obj.stop_reason ?? undefined,
      usage: u
        ? {
            promptTokens: u.input_tokens,
            completionTokens: u.output_tokens,
            totalTokens: (u.input_tokens ?? 0) + (u.output_tokens ?? 0)
          }
        : undefined
    };
  }

  // gemini
  const candidate = obj.candidates?.[0];
  const parts: Array<{ text?: string }> = candidate?.content?.parts ?? [];
  const text = parts.map((p) => p.text ?? '').join('');
  const u = obj.usageMetadata;
  return {
    text,
    finishReason: candidate?.finishReason ?? undefined,
    usage: u
      ? {
          promptTokens: u.promptTokenCount,
          completionTokens: u.candidatesTokenCount,
          totalTokens: u.totalTokenCount
        }
      : undefined
  };
}

/** Parse one SSE `data:` payload. Returns normalized deltas. */
export function parseStreamPayload(family: 'openai' | 'anthropic' | 'gemini', data: string): StreamDelta[] {
  if (data === '[DONE]') return [{ type: 'done', finishReason: 'stop' }];
  let obj: any;
  try {
    obj = JSON.parse(data);
  } catch {
    return [];
  }
  const out: StreamDelta[] = [];

  if (family === 'openai') {
    const delta: string | undefined = obj.choices?.[0]?.delta?.content;
    if (delta) out.push({ type: 'delta', content: delta });
    const finish = obj.choices?.[0]?.finish_reason;
    if (obj.usage) {
      out.push({
        type: 'done',
        finishReason: finish ?? 'stop',
        usage: {
          promptTokens: obj.usage.prompt_tokens,
          completionTokens: obj.usage.completion_tokens,
          totalTokens: obj.usage.total_tokens
        }
      });
    } else if (finish) {
      out.push({ type: 'done', finishReason: finish });
    }
    return out;
  }

  if (family === 'anthropic') {
    switch (obj.type) {
      case 'message_start': {
        const u = obj.message?.usage;
        if (u?.input_tokens !== undefined) {
          return [{ type: 'done', usage: { promptTokens: u.input_tokens } }];
        }
        return [];
      }
      case 'content_block_delta': {
        const text = obj.delta?.text ?? obj.delta?.thinking;
        if (text) out.push({ type: 'delta', content: text });
        return out;
      }
      case 'message_delta': {
        const u = obj.usage;
        out.push({
          type: 'done',
          finishReason: obj.delta?.stop_reason ?? 'stop',
          usage: u?.output_tokens !== undefined ? { completionTokens: u.output_tokens } : undefined
        });
        return out;
      }
      case 'error': {
        const msg = obj.error?.message ?? 'Anthropic stream error';
        return [{ type: 'error', message: msg }];
      }
      default:
        return [];
    }
  }

  // gemini
  const candidate = obj.candidates?.[0];
  const parts: Array<{ text?: string }> = candidate?.content?.parts ?? [];
  const text = parts.map((p) => p.text ?? '').join('');
  if (text) out.push({ type: 'delta', content: text });
  const u = obj.usageMetadata;
  if (candidate?.finishReason || u) {
    out.push({
      type: 'done',
      finishReason: candidate?.finishReason ?? 'stop',
      usage: u
        ? {
            promptTokens: u.promptTokenCount,
            completionTokens: u.candidatesTokenCount,
            totalTokens: u.totalTokenCount
          }
        : undefined
    });
  }
  return out;
}

export function parseHttpError(status: number, bodyText: string): string {
  let detail = '';
  try {
    const obj = JSON.parse(bodyText);
    detail =
      obj?.error?.message ??
      obj?.message ??
      obj?.error?.error?.message ??
      (typeof obj?.error === 'string' ? obj.error : '') ??
      '';
  } catch {
    detail = bodyText.slice(0, 300);
  }
  const fallback = `Provider returned HTTP ${status}`;
  return detail ? `${fallback}: ${detail.slice(0, 300)}` : fallback;
}

const BLOCKED_HEADER_KEYS = new Set([
  'host', 'content-length', 'content-type', 'authorization', 'x-api-key',
  'cookie', 'set-cookie', 'connection', 'transfer-encoding', 'anthropic-version', 'x-goog-api-key'
]);

/** Keep user-defined headers, strip anything that could smuggle auth or framing. */
export function sanitizeCustomHeaders(input?: Record<string, string> | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [rawKey, rawValue] of Object.entries(input)) {
    const key = String(rawKey).trim();
    const value = String(rawValue).trim();
    if (!key || !value) continue;
    if (!/^[a-zA-Z0-9-]{1,64}$/.test(key)) continue;
    if (BLOCKED_HEADER_KEYS.has(key.toLowerCase())) continue;
    if (value.length > 512 || /[\r\n]/.test(value)) continue;
    out[key] = value;
  }
  return out;
}

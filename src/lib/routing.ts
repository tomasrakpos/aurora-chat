/**
 * Universal AI routing engine.
 * Validates the request, resolves the adapter, applies retry/timeout policy,
 * and normalizes streaming + non-streaming traffic to one internal event shape.
 * Never silently switches providers — the caller's explicit selection is used.
 */
import type { ChatMessage, NormalizedUsage, StreamDelta } from '@/lib/types';
import {
  buildChatRequest,
  parseCompletionJson,
  parseHttpError,
  parseStreamPayload,
  type ResolvedProvider
} from '@/lib/providers/adapters';
import { providerMeta } from '@/lib/providers/registry';

export interface RouteParams {
  provider: ResolvedProvider;
  apiKey: string | null;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export class ProviderError extends Error {
  status?: number;
  retryable: boolean;
  constructor(message: string, opts: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.status = opts.status;
    this.retryable = opts.retryable ?? false;
  }
}

const MAX_RETRIES = 2;
const REQUEST_TIMEOUT_MS = 90_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function combinedSignal(caller: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!caller) return timeout;
  // AbortSignal.any is available on Node 20.3+ / modern browsers.
  if (typeof (AbortSignal as any).any === 'function') {
    return (AbortSignal as any).any([caller, timeout]);
  }
  return timeout;
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

async function fetchWithRetry(
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
  callerSignal: AbortSignal | undefined
): Promise<Response> {
  let attempt = 0;
  let lastError: Error | null = null;

  while (attempt <= MAX_RETRIES) {
    if (callerSignal?.aborted) throw new ProviderError('Request cancelled by user', { retryable: false });
    try {
      const res = await fetch(url, { ...init, signal: combinedSignal(callerSignal, REQUEST_TIMEOUT_MS) });
      if (!res.ok && isRetryableStatus(res.status) && attempt < MAX_RETRIES) {
        attempt += 1;
        await sleep(400 * 2 ** attempt + Math.floor(Math.random() * 200));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err as Error;
      const aborted = callerSignal?.aborted;
      if (aborted) throw new ProviderError('Request cancelled by user', { retryable: false });
      const isTimeout = (err as Error).name === 'TimeoutError' || (err as Error).name === 'AbortError';
      if (attempt >= MAX_RETRIES) {
        throw new ProviderError(
          isTimeout ? 'Provider request timed out' : `Network error contacting provider: ${(err as Error).message}`,
          { retryable: true }
        );
      }
      attempt += 1;
      await sleep(400 * 2 ** attempt + Math.floor(Math.random() * 200));
    }
  }
  throw new ProviderError(lastError?.message ?? 'Provider request failed', { retryable: true });
}

export interface StreamChatResult {
  text: string;
  usage?: NormalizedUsage;
  finishReason?: string;
}

/** Stream a completion, invoking onEvent for every normalized delta. */
export async function streamChat(
  params: RouteParams,
  onEvent: (event: StreamDelta) => void
): Promise<StreamChatResult> {
  const family = providerMeta(params.provider.type).family;
  const req = buildChatRequest(params.provider, params.apiKey, { ...params, stream: true });

  const res = await fetchWithRetry(req.url, { method: req.method, headers: req.headers, body: req.body }, params.signal);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ProviderError(parseHttpError(res.status, text), {
      status: res.status,
      retryable: isRetryableStatus(res.status)
    });
  }
  if (!res.body) throw new ProviderError('Provider returned an empty response body');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let usage: NormalizedUsage | undefined;
  let finishReason: string | undefined;

  const mergeUsage = (u?: NormalizedUsage) => {
    if (!u) return;
    usage = {
      promptTokens: u.promptTokens ?? usage?.promptTokens,
      completionTokens: u.completionTokens ?? usage?.completionTokens,
      totalTokens: u.totalTokens ?? usage?.totalTokens
    };
    if (usage.totalTokens === undefined && usage.promptTokens !== undefined && usage.completionTokens !== undefined) {
      usage.totalTokens = usage.promptTokens + usage.completionTokens;
    }
  };

  const handleDataLine = (data: string) => {
    for (const evt of parseStreamPayload(family, data)) {
      if (evt.type === 'delta') {
        fullText += evt.content;
        onEvent(evt);
      } else if (evt.type === 'done') {
        mergeUsage(evt.usage);
        if (evt.finishReason) finishReason = evt.finishReason;
      } else if (evt.type === 'error') {
        onEvent(evt);
      }
    }
  };

  try {
    for (;;) {
      if (params.signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        throw new ProviderError('Request cancelled by user', { retryable: false });
      }
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let idx: number;
      // SSE frames are separated by a blank line.
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        handleDataLine(line.slice(5).trim());
      }
    }
    buffer += decoder.decode();
    const tail = buffer.trim();
    if (tail.startsWith('data:')) handleDataLine(tail.slice(5).trim());
  } finally {
    reader.releaseLock?.();
  }

  onEvent({ type: 'done', usage, finishReason: finishReason ?? 'stop' });
  return { text: fullText, usage, finishReason: finishReason ?? 'stop' };
}

/** Non-streaming completion — used by the agent execution engine's planning passes. */
export async function completeChat(params: RouteParams): Promise<StreamChatResult> {
  const family = providerMeta(params.provider.type).family;
  const req = buildChatRequest(params.provider, params.apiKey, { ...params, stream: false });

  const res = await fetchWithRetry(req.url, { method: req.method, headers: req.headers, body: req.body }, params.signal);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ProviderError(parseHttpError(res.status, text), {
      status: res.status,
      retryable: isRetryableStatus(res.status)
    });
  }
  const json = await res.json().catch(() => null);
  if (!json) throw new ProviderError('Provider returned invalid JSON');
  const parsed = parseCompletionJson(family, json);
  return { text: parsed.text, usage: parsed.usage, finishReason: parsed.finishReason };
}

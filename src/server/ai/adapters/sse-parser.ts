import { AppError } from '@/server/errors/app-error';
import { redactString } from '@/server/logging/logger';

export interface SseEvent {
  event?: string;
  data: string;
}

export async function* parseSseStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<SseEvent, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';

      for (const rawBlock of parts) {
        const lines = rawBlock.split(/\r?\n/);
        let eventName: string | undefined;
        const dataLines: string[] = [];

        for (const line of lines) {
          if (line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }

        if (dataLines.length > 0) {
          yield { event: eventName, data: dataLines.join('\n') };
        }
      }
    }

    if (buffer.trim()) {
      const lines = buffer.split(/\r?\n/);
      let eventName: string | undefined;
      const dataLines: string[] = [];
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
      }
      if (dataLines.length > 0) {
        yield { event: eventName, data: dataLines.join('\n') };
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
}

export async function* parseNdjsonStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<string, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) yield trimmed;
      }
    }
    if (buffer.trim()) {
      yield buffer.trim();
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
}

export async function mapUpstreamHttpError(res: Response, providerLabel: string): Promise<AppError> {
  let detail = '';
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text) as Record<string, unknown>;
      const errObj = (json.error as Record<string, unknown>) ?? json;
      detail = String(errObj.message ?? json.message ?? text);
    } catch {
      detail = text;
    }
  } catch {
    detail = res.statusText;
  }
  const cleanDetail = redactString(detail).slice(0, 320);

  if (res.status === 401 || res.status === 403) {
    return new AppError(
      'PROVIDER_AUTH_ERROR',
      `${providerLabel} authentication failed (${res.status}): ${cleanDetail || 'Invalid API key or insufficient permissions.'}`,
      400,
    );
  }
  if (res.status === 429) {
    return new AppError(
      'PROVIDER_RATE_LIMIT',
      `${providerLabel} rate limit or quota reached (429): ${cleanDetail || 'Please retry shortly.'}`,
      429,
    );
  }
  return new AppError(
    'PROVIDER_ERROR',
    `${providerLabel} error (${res.status}): ${cleanDetail || res.statusText}`,
    502,
  );
}

export function sanitizeCustomHeaders(headers?: Record<string, string>): Record<string, string> {
  if (!headers) return {};
  const forbidden = new Set(['host', 'content-length', 'transfer-encoding', 'connection']);
  const safe: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const cleanKey = k.trim();
    if (!cleanKey || forbidden.has(cleanKey.toLowerCase())) continue;
    if (/[\r\n]/.test(cleanKey) || /[\r\n]/.test(v)) continue;
    safe[cleanKey] = v;
  }
  return safe;
}

export function joinEndpoint(baseUrl: string, endpointPath: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  const ep = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${base}${ep}`;
}

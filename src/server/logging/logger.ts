const SECRET_KEY_PATTERN = /(api[-_]?key|authorization|x-api-key|x-goog-api-key|secret|password|ciphertext|auth_tag|service_role)/i;
const INLINE_TOKEN_PATTERN = /\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gsk_[A-Za-z0-9_-]{16,}|Bearer\s+[A-Za-z0-9._~+/-]{16,})\b/g;

export function redactString(input: string): string {
  return input.replace(INLINE_TOKEN_PATTERN, '[REDACTED_SECRET]');
}

export function sanitizeLogMeta(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogMeta(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = sanitizeLogMeta(val, depth + 1);
    }
  }
  return out;
}

type LogLevel = 'info' | 'warn' | 'error';

function writeLog(level: LogLevel, event: string, meta?: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'test') return;
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? (sanitizeLogMeta(meta) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (event: string, meta?: Record<string, unknown>) => writeLog('info', event, meta),
  warn: (event: string, meta?: Record<string, unknown>) => writeLog('warn', event, meta),
  error: (event: string, meta?: Record<string, unknown>) => writeLog('error', event, meta),
};

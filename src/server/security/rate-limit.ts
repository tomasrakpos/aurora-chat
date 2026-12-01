import { AppError } from '@/server/errors/app-error';

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

export interface RateLimitRule {
  windowMs: number;
  maxRequests: number;
}

export const RATE_LIMIT_RULES: Record<string, RateLimitRule> = {
  chat: { windowMs: 60_000, maxRequests: 40 },
  provider_test: { windowMs: 60_000, maxRequests: 20 },
  agent_exec: { windowMs: 60_000, maxRequests: 25 },
  upload: { windowMs: 60_000, maxRequests: 30 },
  mutation: { windowMs: 60_000, maxRequests: 90 },
  auth: { windowMs: 60_000, maxRequests: 12 },
};

export function enforceRateLimit(actorId: string, scope: keyof typeof RATE_LIMIT_RULES): void {
  const rule = RATE_LIMIT_RULES[scope];
  if (!rule) return;

  const now = Date.now();
  const key = `${scope}:${actorId}`;
  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < rule.windowMs);

  if (entry.timestamps.length >= rule.maxRequests) {
    throw new AppError(
      'RATE_LIMITED',
      `Rate limit exceeded for ${scope}. Please wait a moment before retrying.`,
      429,
    );
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);

  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.timestamps.every((ts) => now - ts >= rule.windowMs)) {
        buckets.delete(k);
      }
    }
  }
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}

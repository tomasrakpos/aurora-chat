import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { rateLimit, resetRateLimits } from '@/lib/rate-limit';

describe('rate limiter', () => {
  beforeEach(() => resetRateLimits());
  afterEach(() => vi.useRealTimers());

  it('allows requests under the limit', () => {
    for (let i = 0; i < 5; i += 1) {
      expect(rateLimit('k', 5, 60_000).ok).toBe(true);
    }
  });

  it('blocks requests over the limit and reports retry-after', () => {
    for (let i = 0; i < 3; i += 1) rateLimit('k', 3, 60_000);
    const blocked = rateLimit('k', 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('uses independent buckets per key', () => {
    for (let i = 0; i < 3; i += 1) rateLimit('a', 3, 60_000);
    expect(rateLimit('b', 3, 60_000).ok).toBe(true);
  });
});

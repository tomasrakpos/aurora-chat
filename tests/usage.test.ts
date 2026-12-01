import { describe, it, expect } from 'vitest';
import { estimateCostUsd } from '@/lib/usage';

describe('usage cost estimation', () => {
  it('computes cost for known models', () => {
    const cost = estimateCostUsd('gpt-4o-mini', { promptTokens: 1_000_000, completionTokens: 1_000_000 });
    expect(cost).toBeCloseTo(0.75, 5);
  });

  it('resolves openrouter-style vendor/model prefixes', () => {
    const cost = estimateCostUsd('deepseek/deepseek-chat', { promptTokens: 1_000_000, completionTokens: 0 });
    expect(cost).toBeCloseTo(0.28, 5);
  });

  it('returns null for unknown models instead of fabricating a price', () => {
    expect(estimateCostUsd('some-random-finetune', { promptTokens: 100, completionTokens: 100 })).toBeNull();
  });

  it('returns null when usage was not reported', () => {
    expect(estimateCostUsd('gpt-4o', undefined)).toBeNull();
    expect(estimateCostUsd('gpt-4o', {})).toBeNull();
  });
});

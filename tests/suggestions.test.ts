import { describe, it, expect } from 'vitest';
import { generateSuggestions } from '@/lib/suggestions';

describe('context-aware suggestions', () => {
  const base = {
    lastUserMessage: 'hello',
    hasFiles: false,
    hasAgents: true,
    hasEnabledProviders: true,
    fileNames: []
  };

  it('returns at most 3 actionable suggestions', () => {
    const out = generateSuggestions({ ...base, lastUserMessage: 'summarize this pdf please' });
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThanOrEqual(3);
    for (const s of out) {
      expect(s.text.length).toBeGreaterThan(3);
      expect(s.action).toBeTruthy();
    }
  });

  it('suggests document actions for PDF conversations', () => {
    const out = generateSuggestions({ ...base, lastUserMessage: 'Analyze the attached PDF contract', hasFiles: true, fileNames: ['contract.pdf'] });
    expect(out.some((s) => /summari|extract/i.test(s.text))).toBe(true);
  });

  it('suggests provider setup when none is connected and no intent matches', () => {
    const out = generateSuggestions({ ...base, lastUserMessage: 'hello there', hasEnabledProviders: false, hasAgents: false });
    expect(out.some((s) => s.action.kind === 'navigate')).toBe(true);
  });

  it('never suggests random unrelated actions for code prompts', () => {
    const out = generateSuggestions({ ...base, lastUserMessage: 'fix this typescript error in the function' });
    expect(out.every((s) => /code|test|production|explain|review/i.test(s.text + s.reason))).toBe(true);
  });

  it('suggestions for writing tasks are actionable', () => {
    const out = generateSuggestions({ ...base, lastUserMessage: 'write me an announcement email' });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((s) => s.action.kind === 'send_message')).toBe(true);
  });
});

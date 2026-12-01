import { describe, it, expect } from 'vitest';
import { detectIntent, chatStatusSequence } from '@/lib/status';

describe('context-aware status detection', () => {
  it('detects document analysis intent and yields document stages', () => {
    const intent = detectIntent('Please analyze this PDF report');
    expect(intent.id).toBe('analyze_document');
    expect(intent.stages.join(' ')).toMatch(/extracting/i);
  });

  it('detects agent creation intent', () => {
    const intent = detectIntent('Build me a new agent for sales outreach');
    expect(intent.id).toBe('create_agent');
  });

  it('detects chat room creation intent', () => {
    const intent = detectIntent('Create a new chat room for the design team');
    expect(intent.id).toBe('create_chat');
  });

  it('falls back to a general profile for unmatched prompts', () => {
    const intent = detectIntent('xyzzy plugh');
    expect(intent.id).toBe('general');
    expect(intent.stages.length).toBeGreaterThanOrEqual(3);
  });

  it('chat status sequence never emits generic filler', () => {
    const stages = chatStatusSequence('Write a go-to-market plan');
    expect(stages.join(' ')).not.toMatch(/^Thinking/i);
    expect(stages.length).toBeGreaterThan(3);
  });
});

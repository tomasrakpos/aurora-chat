import { describe, it, expect } from 'vitest';
import {
  buildChatRequest,
  classifyModelIdAsFree,
  parseCompletionJson,
  parseDiscoveredModels,
  parseModelsResponse,
  parseStreamPayload,
  parseHttpError,
  sanitizeCustomHeaders
} from '@/lib/providers/adapters';

const base = {
  messages: [
    { role: 'system' as const, content: 'You are helpful.' },
    { role: 'user' as const, content: 'Hello' }
  ]
};

describe('provider adapters — request building', () => {
  it('builds an OpenAI-compatible request with auth header and stream_options', () => {
    const req = buildChatRequest(
      { type: 'openai', base_url: null },
      'sk-test',
      { model: 'gpt-4o-mini', ...base, temperature: 0.3, maxTokens: 128, stream: true }
    );
    expect(req.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(req.headers.Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(req.body);
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.stream).toBe(true);
    expect(body.stream_options).toEqual({ include_usage: true });
    expect(body.messages[0]).toEqual({ role: 'system', content: 'You are helpful.' });
    expect(req.family).toBe('openai');
  });

  it('honours a custom OpenAI-compatible base URL', () => {
    const req = buildChatRequest(
      { type: 'openai_compatible', base_url: 'https://my-llm.example.com/v1/' },
      'key',
      { model: 'vendor/model-x', ...base, stream: false }
    );
    expect(req.url).toBe('https://my-llm.example.com/v1/chat/completions');
  });

  it('builds an Anthropic request with top-level system and x-api-key', () => {
    const req = buildChatRequest(
      { type: 'anthropic', base_url: null },
      'sk-ant-test',
      { model: 'claude-sonnet-4-20250514', ...base, maxTokens: 256, stream: false }
    );
    expect(req.url).toBe('https://api.anthropic.com/v1/messages');
    expect(req.headers['x-api-key']).toBe('sk-ant-test');
    expect(req.headers['anthropic-version']).toBe('2023-06-01');
    const body = JSON.parse(req.body);
    expect(body.system).toBe('You are helpful.');
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe('user');
    expect(req.family).toBe('anthropic');
  });

  it('builds a Gemini request with key header, system_instruction and model in path', () => {
    const req = buildChatRequest(
      { type: 'gemini', base_url: null },
      'AIza-test',
      { model: 'gemini-2.5-flash', ...base, temperature: 0.7, maxTokens: 512, stream: true }
    );
    expect(req.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse');
    expect(req.headers['x-goog-api-key']).toBe('AIza-test');
    const body = JSON.parse(req.body);
    expect(body.system_instruction.parts[0].text).toBe('You are helpful.');
    expect(body.contents[0].role).toBe('user');
    expect(body.generationConfig.maxOutputTokens).toBe(512);
    expect(req.family).toBe('gemini');
  });

  it('adds organization header for OpenAI when set', () => {
    const req = buildChatRequest(
      { type: 'openai', base_url: null, organization_id: 'org-123' },
      'sk-test',
      { model: 'gpt-4o', ...base, stream: false }
    );
    expect(req.headers['OpenAI-Organization']).toBe('org-123');
  });
});

describe('provider adapters — response parsing', () => {
  it('parses OpenAI completion JSON with usage', () => {
    const parsed = parseCompletionJson('openai', {
      choices: [{ message: { content: 'Hi there' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }
    });
    expect(parsed.text).toBe('Hi there');
    expect(parsed.usage?.totalTokens).toBe(15);
  });

  it('parses Anthropic completion JSON', () => {
    const parsed = parseCompletionJson('anthropic', {
      content: [{ type: 'text', text: 'Hello' }, { type: 'text', text: ' world' }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 8, output_tokens: 4 }
    });
    expect(parsed.text).toBe('Hello world');
    expect(parsed.usage).toEqual({ promptTokens: 8, completionTokens: 4, totalTokens: 12 });
  });

  it('parses Gemini completion JSON', () => {
    const parsed = parseCompletionJson('gemini', {
      candidates: [{ content: { parts: [{ text: 'Answer' }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 6, totalTokenCount: 9 }
    });
    expect(parsed.text).toBe('Answer');
    expect(parsed.usage?.totalTokens).toBe(9);
  });

  it('parses OpenAI SSE deltas and DONE sentinel', () => {
    expect(parseStreamPayload('openai', '{"choices":[{"delta":{"content":"Hel"}}]}')).toEqual([
      { type: 'delta', content: 'Hel' }
    ]);
    expect(parseStreamPayload('openai', '[DONE]')).toEqual([{ type: 'done', finishReason: 'stop' }]);
  });

  it('captures usage from a chunk with stream_options', () => {
    const events = parseStreamPayload('openai', '{"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":7,"total_tokens":19}}');
    expect(events[0]).toMatchObject({ type: 'done', usage: { totalTokens: 19 } });
  });

  it('parses Anthropic stream events across message_start / content_block_delta / message_delta', () => {
    expect(parseStreamPayload('anthropic', '{"type":"message_start","message":{"usage":{"input_tokens":21}}}')).toEqual([
      { type: 'done', usage: { promptTokens: 21 } }
    ]);
    expect(parseStreamPayload('anthropic', '{"type":"content_block_delta","delta":{"type":"text_delta","text":"abc"}}')).toEqual([
      { type: 'delta', content: 'abc' }
    ]);
    expect(parseStreamPayload('anthropic', '{"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":9}}')).toEqual([
      { type: 'done', finishReason: 'end_turn', usage: { completionTokens: 9 } }
    ]);
  });

  it('parses Gemini SSE payloads', () => {
    const events = parseStreamPayload('gemini', '{"candidates":[{"content":{"parts":[{"text":"chunk"}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":5,"candidatesTokenCount":2,"totalTokenCount":7}}');
    expect(events).toContainEqual({ type: 'delta', content: 'chunk' });
    expect(events).toContainEqual({ type: 'done', finishReason: 'STOP', usage: { promptTokens: 5, completionTokens: 2, totalTokens: 7 } });
  });

  it('model discovery parser strips gemini "models/" prefix and reads data[].id', () => {
    expect(parseModelsResponse('gemini', { models: [{ name: 'models/gemini-2.5-flash' }, { name: 'models/gemini-2.5-pro' }] })).toEqual([
      'gemini-2.5-flash',
      'gemini-2.5-pro'
    ]);
    expect(parseModelsResponse('openai', { data: [{ id: 'gpt-4o' }, { id: 'gpt-4o-mini' }] })).toEqual(['gpt-4o', 'gpt-4o-mini']);
    expect(parseModelsResponse('anthropic', { data: [{ id: 'claude-sonnet-4-20250514' }] })).toEqual(['claude-sonnet-4-20250514']);
  });

  it('extracts a readable message from provider error bodies', () => {
    expect(parseHttpError(401, '{"error":{"message":"Incorrect API key provided"}}')).toContain('Incorrect API key provided');
    expect(parseHttpError(429, '{"error":{"message":"Rate limit reached"}}')).toContain('429');
    expect(parseHttpError(500, 'oops')).toContain('500');
  });

  it('sanitizes custom headers, dropping dangerous and malformed entries', () => {
    const out = sanitizeCustomHeaders({
      'X-Title': 'My App',
      'Authorization': 'Bearer hostile',
      'x-api-key': 'hostile',
      'Content-Type': 'text/plain',
      'Bad Header!': 'nope',
      'X-Newline': 'line1\nline2',
      '': 'empty'
    } as any);
    expect(out['X-Title']).toBe('My App');
    expect(out['Authorization']).toBeUndefined();
    expect(out['x-api-key']).toBeUndefined();
    expect(out['Content-Type']).toBeUndefined();
    expect(out['Bad Header!']).toBeUndefined();
    expect(out['X-Newline']).toBeUndefined();
  });
});

describe('free/paid model classification', () => {
  it('prices of exactly zero (both prompt and completion) mean free', () => {
    const models = parseDiscoveredModels('openai', {
      data: [
        { id: 'meta-llama/llama-3.3-70b-instruct:free', pricing: { prompt: '0', completion: '0' } },
        { id: 'openai/gpt-4o-mini', pricing: { prompt: '0.00000015', completion: '0.0000006' } },
        { id: 'vendor/unknown-pricing', pricing: { prompt: '-1', completion: '-1' } }
      ]
    }, 'openrouter');
    expect(models.map((m) => [m.id, m.isFree])).toEqual([
      ['meta-llama/llama-3.3-70b-instruct:free', true],
      ['openai/gpt-4o-mini', false],
      ['vendor/unknown-pricing', false]
    ]);
    expect(models[0].source).toBe('pricing');
  });

  it('falls back to id heuristics when the provider reports no pricing', () => {
    const models = parseDiscoveredModels('openai', {
      data: [{ id: 'deepseek/deepseek-chat:free' }, { id: 'gpt-4o' }]
    }, 'openai');
    expect(models.map((m) => m.isFree)).toEqual([true, false]);
    expect(classifyModelIdAsFree('foo:free')).toBe(true);
    expect(classifyModelIdAsFree('foo-free')).toBe(true);
    expect(classifyModelIdAsFree('free-foo')).toBe(true);
    expect(classifyModelIdAsFree('freebsd-model')).toBe(false);
    expect(classifyModelIdAsFree('gpt-4o')).toBe(false);
  });

  it('treats self-hosted Ollama models as genuinely free', () => {
    const models = parseDiscoveredModels('openai', {
      data: [{ id: 'llama3.2' }, { id: 'qwen2.5' }]
    }, 'ollama');
    expect(models.every((m) => m.isFree)).toBe(true);
  });

  it('dedupes ids and strips the gemini models/ prefix', () => {
    const models = parseDiscoveredModels('gemini', {
      models: [{ name: 'models/gemini-2.5-flash' }, { name: 'models/gemini-2.5-flash' }]
    });
    expect(models).toHaveLength(1);
    expect(models[0].id).toBe('gemini-2.5-flash');
  });

  it('gemini responses without pricing stay paid unless id says otherwise', () => {
    const models = parseDiscoveredModels('gemini', {
      models: [{ name: 'models/gemini-2.5-pro' }, { name: 'models/gemini-2.5-flash-free' }]
    });
    expect(models.map((m) => m.isFree)).toEqual([false, true]);
  });
});

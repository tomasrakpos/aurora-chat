import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OpenAiCompatibleAdapter } from '@/server/ai/adapters/openai.adapter';
import { AnthropicAdapter } from '@/server/ai/adapters/anthropic.adapter';
import { GeminiAdapter } from '@/server/ai/adapters/gemini.adapter';
import { OllamaAdapter } from '@/server/ai/adapters/ollama.adapter';
import { CustomHttpAdapter } from '@/server/ai/adapters/custom-http.adapter';
import { resetLocalDbForTest } from '@/server/storage/local-fallback';
import { ensureUserBootstrapped } from '@/server/users/user.service';
import { createProvider, updateProvider } from '@/server/providers/provider.service';
import { routeNonStreamingChat } from '@/server/ai/router';
import type { AuthenticatedContext } from '@/server/auth/guard';

function makeSseResponse(lines: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(line));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('Multi-Provider Protocol Adapters & Universal Router', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = 'b'.repeat(64);
    resetLocalDbForTest();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('streams OpenAI / OpenRouter / Groq / DeepSeek SSE chunks and captures real token usage', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      makeSseResponse([
        'data: {"choices":[{"delta":{"content":"Enterprise "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"ready."},"finish_reason":"stop"}],"usage":{"prompt_tokens":14,"completion_tokens":6,"total_tokens":20}}\n\n',
        'data: [DONE]\n\n',
      ]),
    );

    const adapter = new OpenAiCompatibleAdapter();
    const chunks = [];
    for await (const c of adapter.streamChat({
      config: {
        providerId: 'p1',
        providerName: 'OpenAI',
        type: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-test-12345678',
      },
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Ping' }],
      stream: true,
    })) {
      chunks.push(c);
    }

    const text = chunks
      .filter((c) => c.type === 'delta')
      .map((c) => c.text)
      .join('');
    const usage = chunks.find((c) => c.type === 'usage');

    expect(text).toBe('Enterprise ready.');
    expect(usage).toMatchObject({
      type: 'usage',
      usage: {
        promptTokens: 14,
        completionTokens: 6,
        totalTokens: 20,
      },
    });
  });

  it('streams Anthropic Messages API events and extracts system prompt cleanly', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      makeSseResponse([
        'event: message_start\ndata: {"message":{"usage":{"input_tokens":25}}}\n\n',
        'event: content_block_delta\ndata: {"delta":{"type":"text_delta","text":"Claude response"}}\n\n',
        'event: message_delta\ndata: {"delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":9}}\n\n',
        'event: message_stop\ndata: {}\n\n',
      ]),
    );
    globalThis.fetch = fetchSpy;

    const adapter = new AnthropicAdapter();
    const chunks = [];
    for await (const c of adapter.streamChat({
      config: {
        providerId: 'p2',
        providerName: 'Anthropic',
        type: 'anthropic',
        baseUrl: 'https://api.anthropic.com/v1',
        apiKey: 'sk-ant-test',
      },
      model: 'claude-3-5-sonnet-latest',
      messages: [
        { role: 'system', content: 'Strict policy' },
        { role: 'user', content: 'Hello' },
      ],
      stream: true,
    })) {
      chunks.push(c);
    }

    const requestInit = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    const sentBody = JSON.parse(String(requestInit.body)) as Record<string, unknown>;
    expect(sentBody.system).toBe('Strict policy');

    const text = chunks
      .filter((c) => c.type === 'delta')
      .map((c) => c.text)
      .join('');
    expect(text).toBe('Claude response');
  });

  it('streams Google Gemini SSE candidates and reports usageMetadata', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      makeSseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"Gemini flash output"}]}}],"usageMetadata":{"promptTokenCount":10,"candidatesTokenCount":4,"totalTokenCount":14}}\n\n',
      ]),
    );

    const adapter = new GeminiAdapter();
    const chunks = [];
    for await (const c of adapter.streamChat({
      config: {
        providerId: 'p3',
        providerName: 'Gemini',
        type: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        apiKey: 'AIzaTestKey',
      },
      model: 'gemini-2.5-flash',
      messages: [{ role: 'user', content: 'Test' }],
      stream: true,
    })) {
      chunks.push(c);
    }

    expect(chunks.find((c) => c.type === 'delta')?.text).toBe('Gemini flash output');
    const usageChunk = chunks.find((c) => c.type === 'usage');
    expect(usageChunk?.type === 'usage' && usageChunk.usage.totalTokens).toBe(14);
  });

  it('parses Ollama NDJSON streaming chunks without requiring an API key', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      makeSseResponse([
        '{"message":{"content":"Local Llama "},"done":false}\n',
        '{"message":{"content":"complete"},"done":true,"prompt_eval_count":8,"eval_count":5}\n',
      ]),
    );

    const adapter = new OllamaAdapter();
    const chunks = [];
    for await (const c of adapter.streamChat({
      config: {
        providerId: 'p4',
        providerName: 'Ollama',
        type: 'ollama',
        baseUrl: 'https://ollama.example.com',
        apiKey: null,
      },
      model: 'llama3.2',
      messages: [{ role: 'user', content: 'Hi' }],
      stream: true,
    })) {
      chunks.push(c);
    }

    const combined = chunks
      .filter((c) => c.type === 'delta')
      .map((c) => c.text)
      .join('');
    expect(combined).toBe('Local Llama complete');
  });

  it('completes Custom HTTP JSON provider responses without fabricating missing token metrics', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ output: 'Custom enterprise gateway result' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const adapter = new CustomHttpAdapter();
    const res = await adapter.completeChat({
      config: {
        providerId: 'p5',
        providerName: 'Custom Gateway',
        type: 'custom',
        baseUrl: 'https://gateway.example.com',
        apiEndpoint: '/v1/infer',
        apiKey: 'tok-custom',
      },
      model: 'enterprise-llm',
      messages: [{ role: 'user', content: 'Infer' }],
      stream: false,
    });

    expect(res.text).toBe('Custom enterprise gateway result');
    expect(res.usage.totalTokens).toBeNull();
  });

  it('Universal Model Router refuses disabled providers and never silently switches providers', async () => {
    const ctx: AuthenticatedContext = {
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'alice@aurora.local',
      mode: 'local',
      supabase: null,
      admin: null,
    };
    await ensureUserBootstrapped(ctx);

    const p1 = await createProvider(ctx, {
      name: 'Primary OpenAI',
      type: 'openai',
      apiKey: 'sk-valid-primary-123456',
      baseUrl: 'https://api.openai.com/v1',
      isEnabled: false,
      customHeaders: {},
    });

    await createProvider(ctx, {
      name: 'Backup Groq',
      type: 'groq',
      apiKey: 'gsk-valid-backup-123456',
      baseUrl: 'https://api.groq.com/openai/v1',
      isEnabled: true,
      customHeaders: {},
    });

    await expect(
      routeNonStreamingChat({
        ctx,
        providerId: p1.id,
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });

    // Re-enable p1, simulate 429 rate limit -> must surface PROVIDER_RATE_LIMITED rather than switching to Groq
    await updateProvider(ctx, p1.id, { isEnabled: true });
    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 }),
      ),
    );

    await expect(
      routeNonStreamingChat({
        ctx,
        providerId: p1.id,
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Hello' }],
        maxRetries: 0,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_RATE_LIMIT' });
  });
});

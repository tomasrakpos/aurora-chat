import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetLocalDbForTest } from '@/server/storage/local-fallback';
import { ensureUserBootstrapped } from '@/server/users/user.service';
import {
  assertWorkspaceAccess,
  createWorkspace,
  listWorkspaces,
} from '@/server/workspaces/workspace.service';
import {
  createConversation,
  getConversation,
} from '@/server/conversations/conversation.service';
import { createProvider, listProviders } from '@/server/providers/provider.service';
import {
  createAgent,
  duplicateAgent,
  listAgents,
} from '@/server/agents/agent.service';
import {
  cancelAgentExecution,
  createAndStartAgentExecution,
  getAgentExecution,
} from '@/server/executions/execution.service';
import { uploadAndProcessFile } from '@/server/files/file.service';
import {
  classifyTaskIntent,
  getContextualStageMessage,
} from '@/server/status/task-status.service';
import { generateAndSaveSuggestions } from '@/server/suggestions/suggestion.service';
import {
  getUsageDashboardSummary,
  recordUsageTelemetry,
} from '@/server/usage/usage.service';
import { isProviderOperationalForRouting } from '@/components/chat/ModelSelector';
import type { AuthenticatedContext } from '@/server/auth/guard';

const USER_A: AuthenticatedContext = {
  userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'usera@aurora.local',
  mode: 'local',
  supabase: null,
  admin: null,
};

const USER_B: AuthenticatedContext = {
  userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  email: 'userb@aurora.local',
  mode: 'local',
  supabase: null,
  admin: null,
};

describe('Multi-User Isolation, Agent Lifecycle, Document Processing & Telemetry', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = 'c'.repeat(64);
    resetLocalDbForTest();
    await ensureUserBootstrapped(USER_A);
    await ensureUserBootstrapped(USER_B);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('enforces strict cross-user isolation across workspaces, conversations, providers, and agents', async () => {
    const wsA = await createWorkspace(USER_A, { name: 'Confidential R&D' });
    const convA = await createConversation(USER_A, {
      workspaceId: wsA.id,
      title: 'Board Strategy',
    });
    const provA = await createProvider(USER_A, {
      name: 'User A OpenAI',
      type: 'openai',
      apiKey: 'sk-secret-user-a-key-9999',
      baseUrl: 'https://api.openai.com/v1',
      isEnabled: true,
      customHeaders: {},
    });

    // Provider listing never exposes plaintext or ciphertext keys
    const aProviders = await listProviders(USER_A);
    expect(JSON.stringify(aProviders)).not.toContain('sk-secret-user-a-key-9999');
    expect(aProviders[0]?.key_hint).toBe('sk-••••9999');

    // User B cannot see or access User A resources
    const bWorkspaces = await listWorkspaces(USER_B);
    expect(bWorkspaces.some((w) => w.id === wsA.id)).toBe(false);

    await expect(assertWorkspaceAccess(USER_B, wsA.id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await expect(getConversation(USER_B, convA.id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    const bProviders = await listProviders(USER_B);
    expect(bProviders.some((p) => p.id === provA.id)).toBe(false);
  });

  it('filters out non-operational or disconnected providers from available model selectors', async () => {
    const disabledProvider = await createProvider(USER_A, {
      name: 'Disabled OpenAI',
      type: 'openai',
      apiKey: 'sk-disabled-key-123456',
      baseUrl: 'https://api.openai.com/v1',
      isEnabled: false,
      customHeaders: {},
    });
    expect(isProviderOperationalForRouting(disabledProvider)).toBe(false);

    const connected = await createProvider(USER_A, {
      name: 'Connected OpenAI',
      type: 'openai',
      apiKey: 'sk-valid-key-12345678',
      baseUrl: 'https://api.openai.com/v1',
      isEnabled: true,
      customHeaders: {},
    });
    expect(isProviderOperationalForRouting(connected)).toBe(true);
  });

  it('extracts text from uploaded Markdown/CSV/JSON documents and blocks unsupported executables', async () => {
    const ws = (await listWorkspaces(USER_A))[0]!;

    const mdFile = await uploadAndProcessFile(USER_A, {
      workspaceId: ws.id,
      fileName: 'architecture.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# System Spec\nZero-trust encrypted vault.'),
    });
    expect(mdFile.extracted_text).toContain('Zero-trust encrypted vault.');

    await expect(
      uploadAndProcessFile(USER_A, {
        workspaceId: ws.id,
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        buffer: Buffer.from('MZ'),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('runs the full structured Agent Execution lifecycle with real tool invocation and supports cancellation', async () => {
    const ws = (await listWorkspaces(USER_A))[0]!;
    const provider = await createProvider(USER_A, {
      name: 'OpenAI Prod',
      type: 'openai',
      apiKey: 'sk-prod-agent-key-123456',
      baseUrl: 'https://api.openai.com/v1',
      defaultModel: 'gpt-4o-mini',
      isEnabled: true,
      customHeaders: {},
    });

    const agent = await createAgent(USER_A, {
      workspaceId: ws.id,
      name: 'Quantitative Auditor',
      description: 'Audits numbers and workspace context',
      avatar: { icon: 'cpu', tint: 'graphite' },
      systemInstructions: 'Verify calculations accurately.',
      providerId: provider.id,
      model: 'gpt-4o-mini',
      temperature: 0.2,
      maxTokens: 1024,
      tools: ['math_evaluator', 'workspace_knowledge'],
      knowledge: [{ id: 'k1', name: 'SLA Target', type: 'note', content: '99.95% uptime' }],
      memorySetting: 'conversation',
      permissions: { allowFiles: true, allowWeb: false },
      status: 'active',
    });

    const clone = await duplicateAgent(USER_A, agent.id);
    expect(clone.name).toContain('Copy');
    expect((await listAgents(USER_A, ws.id)).length).toBe(2);

    // Mock OpenAI completion for the agent execution
    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: '## Audit Result\nCalculated result verified against 99.95% SLA.',
                },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 80, completion_tokens: 24, total_tokens: 104 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const completed = await createAndStartAgentExecution(USER_A, agent.id, {
      workspaceId: ws.id,
      task: 'Calculate (120 * 4) + 20 and check SLA policy',
      locale: 'en',
      awaitCompletion: true,
    });

    expect(completed.status).toBe('completed');
    expect(completed.progress).toBe(100);
    expect(completed.result).toContain('99.95% SLA');

    const detailed = await getAgentExecution(USER_A, completed.id);
    const eventTypes = detailed.events?.map((e) => e.type) ?? [];
    expect(eventTypes).toContain('plan');
    expect(eventTypes).toContain('tool_call');
    expect(eventTypes).toContain('tool_result');
    expect(eventTypes).toContain('complete');

    // Test cancellation on a background execution
    const bgExec = await createAndStartAgentExecution(USER_A, agent.id, {
      workspaceId: ws.id,
      task: 'Background task to cancel',
      awaitCompletion: false,
    });
    const cancelled = await cancelAgentExecution(USER_A, bgExec.id);
    expect(['cancelled', 'completed']).toContain(cancelled.status);
  });

  it('produces context-aware task stages (EN & FA), suggestions, and honest non-fabricated usage metrics', async () => {
    const ws = (await listWorkspaces(USER_A))[0]!;
    const conv = await createConversation(USER_A, {
      workspaceId: ws.id,
      title: 'Engineering Audit',
    });

    const pdfIntent = classifyTaskIntent('تحلیل فایل گزارش مالی', {
      hasFiles: true,
      hasPdf: true,
    });
    expect(pdfIntent).toBe('document_analysis');
    const faMsg = getContextualStageMessage(pdfIntent, 'document_extract', 'fa');
    expect(faMsg.length).toBeGreaterThan(5);

    const chips = await generateAndSaveSuggestions(USER_A, {
      conversationId: conv.id,
      userPrompt: 'Build a TypeScript parser',
      locale: 'en',
    });
    expect(chips.length).toBeGreaterThan(0);

    // Record usage where provider did NOT report tokens -> tokens & cost must remain null, never fabricated
    await recordUsageTelemetry(USER_A, {
      model: 'custom-unmetered-model',
      promptTokens: null,
      completionTokens: null,
      totalTokens: null,
      durationMs: 310,
      status: 'success',
    });

    const summary = await getUsageDashboardSummary(USER_A);
    expect(summary.totalRequests).toBeGreaterThanOrEqual(1);
    const customRow = summary.recentRecords.find((r) => r.model === 'custom-unmetered-model');
    expect(customRow?.total_tokens).toBeNull();
    expect(customRow?.estimated_cost_usd).toBeNull();
  });
});

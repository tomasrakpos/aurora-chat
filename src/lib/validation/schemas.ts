import { z } from 'zod';

export const providerTypeSchema = z.enum([
  'openai',
  'anthropic',
  'gemini',
  'openrouter',
  'deepseek',
  'groq',
  'together',
  'mistral',
  'ollama',
  'openai_compatible',
  'custom',
]);

export const createProviderSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: providerTypeSchema,
  apiKey: z.string().trim().max(2000).optional(),
  baseUrl: z.string().trim().max(500).optional().nullable(),
  apiEndpoint: z.string().trim().max(300).optional().nullable(),
  defaultModel: z.string().trim().max(200).optional().nullable(),
  customModelId: z.string().trim().max(200).optional().nullable(),
  organizationId: z.string().trim().max(200).optional().nullable(),
  projectId: z.string().trim().max(200).optional().nullable(),
  customHeaders: z.record(z.string().max(100), z.string().max(1000)).optional().default({}),
  description: z.string().trim().max(500).optional().nullable(),
  isEnabled: z.boolean().optional().default(true),
});

export const updateProviderSchema = createProviderSchema.partial().extend({
  clearApiKey: z.boolean().optional(),
});

export const createCustomModelSchema = z.object({
  modelId: z.string().trim().min(1).max(200),
  name: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  contextWindow: z.number().int().min(512).max(10_000_000).optional().nullable(),
  isFree: z.boolean().optional().default(false),
  isEnabled: z.boolean().optional().default(true),
});

export const updateModelSchema = z.object({
  isEnabled: z.boolean().optional(),
  name: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  defaultProviderId: z.string().uuid().optional().nullable(),
  defaultModel: z.string().trim().max(200).optional().nullable(),
  color: z.string().trim().max(20).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export const updateWorkspaceSchema = createWorkspaceSchema.partial();

export const createConversationSchema = z.object({
  workspaceId: z.string().uuid(),
  title: z.string().trim().min(1).max(200).optional(),
  agentId: z.string().uuid().optional().nullable(),
});

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional(),
  agentId: z.string().uuid().optional().nullable(),
});

export const updateMessageSchema = z.object({
  content: z.string().trim().min(1).max(100_000),
  truncateAfter: z.boolean().optional().default(false),
});

export const chatStreamRequestSchema = z.object({
  conversationId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  providerId: z.string().uuid(),
  model: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(100_000),
  agentId: z.string().uuid().optional().nullable(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(128_000).optional(),
  topP: z.number().min(0).max(1).optional(),
  fileIds: z.array(z.string().uuid()).max(10).optional().default([]),
  regenerateMessageId: z.string().uuid().optional(),
  skipUserInsert: z.boolean().optional().default(false),
  locale: z.enum(['en', 'fa']).optional().default('en'),
});

export const createAgentSchema = z.object({
  workspaceId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional().nullable(),
  avatar: z
    .object({
      icon: z.enum([
        'bot',
        'cpu',
        'terminal',
        'file-search',
        'shield',
        'sparkles',
        'workflow',
        'database',
        'globe',
        'layers',
      ]),
      tint: z.string().max(40).default('graphite'),
    })
    .optional(),
  systemInstructions: z.string().max(30_000).default(''),
  providerId: z.string().uuid().optional().nullable(),
  model: z.string().trim().max(200).optional().nullable(),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(1).max(200_000).default(2048),
  tools: z.array(z.string().min(1).max(80)).max(20).default([]),
  knowledge: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1).max(200),
        type: z.enum(['file', 'note']),
        content: z.string().max(50_000).optional(),
      }),
    )
    .max(20)
    .default([]),
  memorySetting: z.enum(['none', 'conversation']).default('conversation'),
  permissions: z
    .object({
      allowWeb: z.boolean().default(false),
      allowFiles: z.boolean().default(true),
      requireApproval: z.boolean().optional().default(false),
    })
    .default({ allowWeb: false, allowFiles: true, requireApproval: false }),
  status: z.enum(['active', 'paused', 'archived']).default('active'),
});

export const updateAgentSchema = createAgentSchema.partial();

export const executeAgentSchema = z.object({
  task: z.string().trim().min(1).max(30_000),
  workspaceId: z.string().uuid().optional().nullable(),
  conversationId: z.string().uuid().optional().nullable(),
  fileIds: z.array(z.string().uuid()).max(10).optional().default([]),
  providerIdOverride: z.string().uuid().optional().nullable(),
  modelOverride: z.string().trim().max(200).optional().nullable(),
  locale: z.enum(['en', 'fa']).optional().default('en'),
  background: z.boolean().optional().default(true),
});

export const updateMeSchema = z.object({
  username: z.string().trim().min(2).max(50).optional(),
  fullName: z.string().trim().max(100).optional().nullable(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  locale: z.enum(['en', 'fa']).optional(),
  sidebarCollapsed: z.boolean().optional(),
  defaultProviderId: z.string().uuid().optional().nullable(),
  defaultModel: z.string().trim().max(200).optional().nullable(),
});

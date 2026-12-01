import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { BUILT_IN_TOOLS } from '@/server/agents/tools-registry';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { AgentIconKey, AgentRecord, AgentToolRecord } from '@/types/domain';

function mapAgentRow(row: Record<string, unknown>, toolRows?: AgentToolRecord[]): AgentRecord {
  const avatarRaw = (row.avatar as Record<string, string>) ?? {};
  const toolsJson = Array.isArray(row.tools) ? (row.tools as string[]) : [];
  const syncedKeys =
    toolRows && toolRows.length > 0
      ? toolRows.filter((t) => t.is_enabled).map((t) => t.tool_key)
      : toolsJson;

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    workspace_id: row.workspace_id ? String(row.workspace_id) : null,
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    avatar: {
      icon: (avatarRaw.icon as AgentIconKey) || 'bot',
      tint: avatarRaw.tint || 'graphite',
    },
    system_instructions: String(row.system_instructions ?? ''),
    provider_id: row.provider_id ? String(row.provider_id) : null,
    model: row.model ? String(row.model) : null,
    temperature: typeof row.temperature === 'number' ? row.temperature : 0.7,
    max_tokens: typeof row.max_tokens === 'number' ? row.max_tokens : 2048,
    tools: syncedKeys,
    agent_tools: toolRows ?? [],
    knowledge: Array.isArray(row.knowledge)
      ? (row.knowledge as AgentRecord['knowledge'])
      : [],
    memory_setting: (row.memory_setting as AgentRecord['memory_setting']) ?? 'conversation',
    permissions: (row.permissions as AgentRecord['permissions']) ?? {
      allowWeb: false,
      allowFiles: true,
    },
    status: (row.status as AgentRecord['status']) ?? 'active',
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

async function syncAgentToolsTable(
  ctx: AuthenticatedContext,
  agentId: string,
  toolKeys: string[],
): Promise<AgentToolRecord[]> {
  const uniqueKeys = Array.from(new Set(toolKeys));
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    await ctx.supabase.from('agent_tools').delete().eq('agent_id', agentId);
    if (uniqueKeys.length === 0) return [];

    const rowsToInsert = uniqueKeys.map((key) => {
      const def = BUILT_IN_TOOLS.find((t) => t.key === key);
      return {
        agent_id: agentId,
        tool_key: key,
        name: def?.name ?? key,
        description: def?.description ?? null,
        config: {},
        is_enabled: true,
      };
    });

    const { data } = await ctx.supabase
      .from('agent_tools')
      .insert(rowsToInsert)
      .select('*');

    return (data ?? []).map((r) => ({
      id: String(r.id),
      agent_id: String(r.agent_id),
      tool_key: String(r.tool_key),
      name: String(r.name),
      description: r.description ? String(r.description) : null,
      config: (r.config as Record<string, unknown>) ?? {},
      is_enabled: Boolean(r.is_enabled),
      created_at: String(r.created_at),
    }));
  }

  const db = readLocalDb();
  db.agent_tools = db.agent_tools.filter((t) => t.agent_id !== agentId);
  const created: AgentToolRecord[] = uniqueKeys.map((key) => {
    const def = BUILT_IN_TOOLS.find((t) => t.key === key);
    return {
      id: crypto.randomUUID(),
      agent_id: agentId,
      tool_key: key,
      name: def?.name ?? key,
      description: def?.description ?? null,
      config: {},
      is_enabled: true,
      created_at: now,
    };
  });
  db.agent_tools.push(...created);
  writeLocalDb(db);
  return created;
}

export async function listAgents(
  ctx: AuthenticatedContext,
  workspaceId?: string,
): Promise<AgentRecord[]> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    let q = ctx.supabase
      .from('agents')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('updated_at', { ascending: false });

    if (workspaceId) {
      q = q.or(`workspace_id.eq.${workspaceId},workspace_id.is.null`);
    }

    const { data, error } = await q;
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    const agentIds = (data ?? []).map((a) => String(a.id));

    let toolsByAgent = new Map<string, AgentToolRecord[]>();
    if (agentIds.length > 0) {
      const { data: tData } = await ctx.supabase
        .from('agent_tools')
        .select('*')
        .in('agent_id', agentIds);
      toolsByAgent = new Map<string, AgentToolRecord[]>();
      for (const tr of tData ?? []) {
        const aid = String(tr.agent_id);
        const arr = toolsByAgent.get(aid) ?? [];
        arr.push({
          id: String(tr.id),
          agent_id: aid,
          tool_key: String(tr.tool_key),
          name: String(tr.name),
          description: tr.description ? String(tr.description) : null,
          config: (tr.config as Record<string, unknown>) ?? {},
          is_enabled: Boolean(tr.is_enabled),
          created_at: String(tr.created_at),
        });
        toolsByAgent.set(aid, arr);
      }
    }

    return (data ?? []).map((row) =>
      mapAgentRow(row as Record<string, unknown>, toolsByAgent.get(String(row.id))),
    );
  }

  const db = readLocalDb();
  return db.agents
    .filter(
      (a) =>
        a.user_id === ctx.userId &&
        (!workspaceId || a.workspace_id === null || a.workspace_id === workspaceId),
    )
    .map((a) => ({
      ...a,
      agent_tools: db.agent_tools.filter((t) => t.agent_id === a.id),
    }));
}

export async function getAgent(ctx: AuthenticatedContext, agentId: string): Promise<AgentRecord> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('agents')
      .select('*')
      .eq('id', agentId)
      .eq('user_id', ctx.userId)
      .maybeSingle();

    if (error || !data) {
      throw new AppError('NOT_FOUND', 'Agent not found or access denied.', 404);
    }

    const { data: tData } = await ctx.supabase
      .from('agent_tools')
      .select('*')
      .eq('agent_id', agentId);

    const toolRecords: AgentToolRecord[] = (tData ?? []).map((tr) => ({
      id: String(tr.id),
      agent_id: String(tr.agent_id),
      tool_key: String(tr.tool_key),
      name: String(tr.name),
      description: tr.description ? String(tr.description) : null,
      config: (tr.config as Record<string, unknown>) ?? {},
      is_enabled: Boolean(tr.is_enabled),
      created_at: String(tr.created_at),
    }));

    return mapAgentRow(data as Record<string, unknown>, toolRecords);
  }

  const db = readLocalDb();
  const agent = db.agents.find((a) => a.id === agentId && a.user_id === ctx.userId);
  if (!agent) throw new AppError('NOT_FOUND', 'Agent not found.', 404);
  return {
    ...agent,
    agent_tools: db.agent_tools.filter((t) => t.agent_id === agent.id),
  };
}

export async function createAgent(
  ctx: AuthenticatedContext,
  input: {
    workspaceId?: string | null;
    name: string;
    description?: string | null;
    avatar?: { icon: AgentIconKey; tint: string };
    systemInstructions?: string;
    providerId?: string | null;
    model?: string | null;
    temperature?: number;
    maxTokens?: number;
    tools?: string[];
    knowledge?: AgentRecord['knowledge'];
    memorySetting?: 'none' | 'conversation';
    permissions?: AgentRecord['permissions'];
    status?: AgentRecord['status'];
  },
): Promise<AgentRecord> {
  const now = new Date().toISOString();
  const tools = input.tools ?? [];

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('agents')
      .insert({
        user_id: ctx.userId,
        workspace_id: input.workspaceId ?? null,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        avatar: input.avatar ?? { icon: 'bot', tint: 'graphite' },
        system_instructions: input.systemInstructions ?? '',
        provider_id: input.providerId ?? null,
        model: input.model?.trim() || null,
        temperature: input.temperature ?? 0.7,
        max_tokens: input.maxTokens ?? 2048,
        tools,
        knowledge: input.knowledge ?? [],
        memory_setting: input.memorySetting ?? 'conversation',
        permissions: input.permissions ?? { allowWeb: false, allowFiles: true },
        status: input.status ?? 'active',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to create agent.', 400);
    }

    const toolRows = await syncAgentToolsTable(ctx, String(data.id), tools);
    return mapAgentRow(data as Record<string, unknown>, toolRows);
  }

  const db = readLocalDb();
  const agentId = crypto.randomUUID();
  const record: AgentRecord = {
    id: agentId,
    user_id: ctx.userId,
    workspace_id: input.workspaceId ?? null,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    avatar: input.avatar ?? { icon: 'bot', tint: 'graphite' },
    system_instructions: input.systemInstructions ?? '',
    provider_id: input.providerId ?? null,
    model: input.model?.trim() || null,
    temperature: input.temperature ?? 0.7,
    max_tokens: input.maxTokens ?? 2048,
    tools,
    knowledge: input.knowledge ?? [],
    memory_setting: input.memorySetting ?? 'conversation',
    permissions: input.permissions ?? { allowWeb: false, allowFiles: true },
    status: input.status ?? 'active',
    created_at: now,
    updated_at: now,
  };
  db.agents.push(record);
  writeLocalDb(db);
  const toolRows = await syncAgentToolsTable(ctx, agentId, tools);
  return { ...record, agent_tools: toolRows };
}

export async function updateAgent(
  ctx: AuthenticatedContext,
  agentId: string,
  input: Partial<{
    workspaceId: string | null;
    name: string;
    description: string | null;
    avatar: { icon: AgentIconKey; tint: string };
    systemInstructions: string;
    providerId: string | null;
    model: string | null;
    temperature: number;
    maxTokens: number;
    tools: string[];
    knowledge: AgentRecord['knowledge'];
    memorySetting: 'none' | 'conversation';
    permissions: AgentRecord['permissions'];
    status: AgentRecord['status'];
  }>,
): Promise<AgentRecord> {
  await getAgent(ctx, agentId);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = { updated_at: now };
    if (input.workspaceId !== undefined) patch.workspace_id = input.workspaceId;
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.description !== undefined) patch.description = input.description?.trim() || null;
    if (input.avatar !== undefined) patch.avatar = input.avatar;
    if (input.systemInstructions !== undefined) patch.system_instructions = input.systemInstructions;
    if (input.providerId !== undefined) patch.provider_id = input.providerId;
    if (input.model !== undefined) patch.model = input.model?.trim() || null;
    if (input.temperature !== undefined) patch.temperature = input.temperature;
    if (input.maxTokens !== undefined) patch.max_tokens = input.maxTokens;
    if (input.tools !== undefined) patch.tools = input.tools;
    if (input.knowledge !== undefined) patch.knowledge = input.knowledge;
    if (input.memorySetting !== undefined) patch.memory_setting = input.memorySetting;
    if (input.permissions !== undefined) patch.permissions = input.permissions;
    if (input.status !== undefined) patch.status = input.status;

    const { error } = await ctx.supabase
      .from('agents')
      .update(patch)
      .eq('id', agentId)
      .eq('user_id', ctx.userId);
    if (error) throw new AppError('VALIDATION_ERROR', error.message, 400);

    if (input.tools !== undefined) {
      await syncAgentToolsTable(ctx, agentId, input.tools);
    }
    return getAgent(ctx, agentId);
  }

  const db = readLocalDb();
  const agent = db.agents.find((a) => a.id === agentId && a.user_id === ctx.userId);
  if (!agent) throw new AppError('NOT_FOUND', 'Agent not found.', 404);

  if (input.workspaceId !== undefined) agent.workspace_id = input.workspaceId;
  if (input.name !== undefined) agent.name = input.name.trim();
  if (input.description !== undefined) agent.description = input.description?.trim() || null;
  if (input.avatar !== undefined) agent.avatar = input.avatar;
  if (input.systemInstructions !== undefined) agent.system_instructions = input.systemInstructions;
  if (input.providerId !== undefined) agent.provider_id = input.providerId;
  if (input.model !== undefined) agent.model = input.model?.trim() || null;
  if (input.temperature !== undefined) agent.temperature = input.temperature;
  if (input.maxTokens !== undefined) agent.max_tokens = input.maxTokens;
  if (input.tools !== undefined) agent.tools = input.tools;
  if (input.knowledge !== undefined) agent.knowledge = input.knowledge;
  if (input.memorySetting !== undefined) agent.memory_setting = input.memorySetting;
  if (input.permissions !== undefined) agent.permissions = input.permissions;
  if (input.status !== undefined) agent.status = input.status;
  agent.updated_at = now;
  writeLocalDb(db);

  if (input.tools !== undefined) {
    await syncAgentToolsTable(ctx, agentId, input.tools);
  }
  return getAgent(ctx, agentId);
}

export async function duplicateAgent(
  ctx: AuthenticatedContext,
  agentId: string,
): Promise<AgentRecord> {
  const source = await getAgent(ctx, agentId);
  return createAgent(ctx, {
    workspaceId: source.workspace_id,
    name: `${source.name} (Copy)`.slice(0, 80),
    description: source.description,
    avatar: source.avatar,
    systemInstructions: source.system_instructions,
    providerId: source.provider_id,
    model: source.model,
    temperature: source.temperature,
    maxTokens: source.max_tokens,
    tools: source.tools,
    knowledge: source.knowledge,
    memorySetting: source.memory_setting,
    permissions: source.permissions,
    status: source.status,
  });
}

export async function deleteAgent(ctx: AuthenticatedContext, agentId: string): Promise<void> {
  await getAgent(ctx, agentId);
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { error } = await ctx.supabase
      .from('agents')
      .delete()
      .eq('id', agentId)
      .eq('user_id', ctx.userId);
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return;
  }
  const db = readLocalDb();
  db.agent_tools = db.agent_tools.filter((t) => t.agent_id !== agentId);
  db.agents = db.agents.filter((a) => !(a.id === agentId && a.user_id === ctx.userId));
  writeLocalDb(db);
}

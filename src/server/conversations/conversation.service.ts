import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import { assertWorkspaceAccess } from '@/server/workspaces/workspace.service';
import type { ConversationRecord } from '@/types/domain';

function mapConversation(row: Record<string, unknown>): ConversationRecord {
  return {
    id: String(row.id),
    workspace_id: String(row.workspace_id),
    title: String(row.title ?? 'New conversation'),
    agent_id: row.agent_id ? String(row.agent_id) : null,
    pinned: Boolean(row.pinned),
    archived: Boolean(row.archived),
    created_by: String(row.created_by),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listConversations(
  ctx: AuthenticatedContext,
  params: {
    workspaceId?: string;
    search?: string;
    includeArchived?: boolean;
    limit?: number;
    offset?: number;
  } = {},
): Promise<ConversationRecord[]> {
  const limit = Math.min(Math.max(params.limit ?? 100, 1), 250);
  const offset = Math.max(params.offset ?? 0, 0);

  if (params.workspaceId) {
    await assertWorkspaceAccess(ctx, params.workspaceId);
  }

  if (ctx.mode === 'supabase' && ctx.supabase) {
    let query = ctx.supabase
      .from('conversations')
      .select('*')
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (params.workspaceId) {
      query = query.eq('workspace_id', params.workspaceId);
    }
    if (!params.includeArchived) {
      query = query.eq('archived', false);
    }
    if (params.search?.trim()) {
      query = query.ilike('title', `%${params.search.trim()}%`);
    }

    const { data, error } = await query;
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return (data ?? []).map((r) => mapConversation(r as Record<string, unknown>));
  }

  const db = readLocalDb();
  const memberWsIds = new Set([
    ...db.workspaces.filter((w) => w.owner_id === ctx.userId).map((w) => w.id),
    ...db.workspace_members.filter((m) => m.user_id === ctx.userId).map((m) => m.workspace_id),
  ]);

  let items = db.conversations.filter((c) => memberWsIds.has(c.workspace_id));
  if (params.workspaceId) {
    items = items.filter((c) => c.workspace_id === params.workspaceId);
  }
  if (!params.includeArchived) {
    items = items.filter((c) => !c.archived);
  }
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    items = items.filter((c) => c.title.toLowerCase().includes(q));
  }
  items.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updated_at.localeCompare(a.updated_at);
  });
  return items.slice(offset, offset + limit);
}

export async function getConversation(
  ctx: AuthenticatedContext,
  conversationId: string,
): Promise<ConversationRecord> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .maybeSingle();
    if (error || !data) {
      throw new AppError('NOT_FOUND', 'Conversation not found or access denied.', 404);
    }
    return mapConversation(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new AppError('NOT_FOUND', 'Conversation not found.', 404);
  await assertWorkspaceAccess(ctx, conv.workspace_id);
  return conv;
}

export async function createConversation(
  ctx: AuthenticatedContext,
  input: {
    workspaceId: string;
    title?: string;
    agentId?: string | null;
  },
): Promise<ConversationRecord> {
  await assertWorkspaceAccess(ctx, input.workspaceId);
  const now = new Date().toISOString();
  const title = input.title?.trim() || 'New conversation';

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('conversations')
      .insert({
        workspace_id: input.workspaceId,
        title,
        agent_id: input.agentId ?? null,
        created_by: ctx.userId,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to create conversation.', 400);
    }
    return mapConversation(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const conv: ConversationRecord = {
    id: crypto.randomUUID(),
    workspace_id: input.workspaceId,
    title,
    agent_id: input.agentId ?? null,
    pinned: false,
    archived: false,
    created_by: ctx.userId,
    created_at: now,
    updated_at: now,
  };
  db.conversations.push(conv);
  writeLocalDb(db);
  return conv;
}

export async function updateConversation(
  ctx: AuthenticatedContext,
  conversationId: string,
  input: {
    title?: string;
    pinned?: boolean;
    archived?: boolean;
    agentId?: string | null;
  },
): Promise<ConversationRecord> {
  await getConversation(ctx, conversationId);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = { updated_at: now };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.pinned !== undefined) patch.pinned = input.pinned;
    if (input.archived !== undefined) patch.archived = input.archived;
    if (input.agentId !== undefined) patch.agent_id = input.agentId;

    const { data, error } = await ctx.supabase
      .from('conversations')
      .update(patch)
      .eq('id', conversationId)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to update conversation.', 400);
    }
    return mapConversation(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new AppError('NOT_FOUND', 'Conversation not found.', 404);
  if (input.title !== undefined) conv.title = input.title.trim();
  if (input.pinned !== undefined) conv.pinned = input.pinned;
  if (input.archived !== undefined) conv.archived = input.archived;
  if (input.agentId !== undefined) conv.agent_id = input.agentId;
  conv.updated_at = now;
  writeLocalDb(db);
  return conv;
}

export async function touchConversation(
  ctx: AuthenticatedContext,
  conversationId: string,
  maybeNewTitle?: string,
): Promise<void> {
  const now = new Date().toISOString();
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = { updated_at: now };
    if (maybeNewTitle) patch.title = maybeNewTitle;
    await ctx.supabase.from('conversations').update(patch).eq('id', conversationId);
    return;
  }
  const db = readLocalDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (conv) {
    conv.updated_at = now;
    if (maybeNewTitle) conv.title = maybeNewTitle;
    writeLocalDb(db);
  }
}

export async function deleteConversation(
  ctx: AuthenticatedContext,
  conversationId: string,
): Promise<void> {
  await getConversation(ctx, conversationId);
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { error } = await ctx.supabase.from('conversations').delete().eq('id', conversationId);
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return;
  }

  const db = readLocalDb();
  db.messages = db.messages.filter((m) => m.conversation_id !== conversationId);
  db.suggestions = db.suggestions.filter((s) => s.conversation_id !== conversationId);
  db.conversations = db.conversations.filter((c) => c.id !== conversationId);
  writeLocalDb(db);
}

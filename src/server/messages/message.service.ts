import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import { getConversation } from '@/server/conversations/conversation.service';
import type { MessageRecord, MessageRole, MessageStatus } from '@/types/domain';

function mapMessage(row: Record<string, unknown>): MessageRecord {
  return {
    id: String(row.id),
    conversation_id: String(row.conversation_id),
    role: row.role as MessageRole,
    content: String(row.content ?? ''),
    provider_id: row.provider_id ? String(row.provider_id) : null,
    model: row.model ? String(row.model) : null,
    status: (row.status as MessageStatus) ?? 'complete',
    prompt_tokens: typeof row.prompt_tokens === 'number' ? row.prompt_tokens : null,
    completion_tokens: typeof row.completion_tokens === 'number' ? row.completion_tokens : null,
    duration_ms: typeof row.duration_ms === 'number' ? row.duration_ms : null,
    metadata: (row.metadata as MessageRecord['metadata']) ?? {},
    edited_at: row.edited_at ? String(row.edited_at) : null,
    created_at: String(row.created_at),
  };
}

export async function listMessages(
  ctx: AuthenticatedContext,
  conversationId: string,
  options: { limit?: number; before?: string } = {},
): Promise<MessageRecord[]> {
  await getConversation(ctx, conversationId);
  const limit = Math.min(Math.max(options.limit ?? 200, 1), 500);

  if (ctx.mode === 'supabase' && ctx.supabase) {
    let query = ctx.supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(limit);

    if (options.before) {
      query = query.lt('created_at', options.before);
    }

    const { data, error } = await query;
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return (data ?? []).map((r) => mapMessage(r as Record<string, unknown>));
  }

  const db = readLocalDb();
  let list = db.messages.filter((m) => m.conversation_id === conversationId);
  if (options.before) {
    list = list.filter((m) => m.created_at < options.before!);
  }
  list.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return list.slice(-limit);
}

export async function createMessage(
  ctx: AuthenticatedContext,
  input: {
    conversationId: string;
    role: MessageRole;
    content: string;
    providerId?: string | null;
    model?: string | null;
    status?: MessageStatus;
    promptTokens?: number | null;
    completionTokens?: number | null;
    durationMs?: number | null;
    metadata?: MessageRecord['metadata'];
  },
): Promise<MessageRecord> {
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('messages')
      .insert({
        conversation_id: input.conversationId,
        role: input.role,
        content: input.content,
        provider_id: input.providerId ?? null,
        model: input.model ?? null,
        status: input.status ?? 'complete',
        prompt_tokens: input.promptTokens ?? null,
        completion_tokens: input.completionTokens ?? null,
        duration_ms: input.durationMs ?? null,
        metadata: input.metadata ?? {},
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('INTERNAL_ERROR', error?.message ?? 'Failed to persist message.', 500);
    }
    return mapMessage(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const msg: MessageRecord = {
    id: crypto.randomUUID(),
    conversation_id: input.conversationId,
    role: input.role,
    content: input.content,
    provider_id: input.providerId ?? null,
    model: input.model ?? null,
    status: input.status ?? 'complete',
    prompt_tokens: input.promptTokens ?? null,
    completion_tokens: input.completionTokens ?? null,
    duration_ms: input.durationMs ?? null,
    metadata: input.metadata ?? {},
    edited_at: null,
    created_at: now,
  };
  db.messages.push(msg);
  writeLocalDb(db);
  return msg;
}

export async function finalizeAssistantMessage(
  ctx: AuthenticatedContext,
  messageId: string,
  patch: {
    content: string;
    status: MessageStatus;
    promptTokens?: number | null;
    completionTokens?: number | null;
    durationMs?: number | null;
    metadata?: MessageRecord['metadata'];
  },
): Promise<MessageRecord | null> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data } = await ctx.supabase
      .from('messages')
      .update({
        content: patch.content,
        status: patch.status,
        prompt_tokens: patch.promptTokens ?? null,
        completion_tokens: patch.completionTokens ?? null,
        duration_ms: patch.durationMs ?? null,
        ...(patch.metadata ? { metadata: patch.metadata } : {}),
      })
      .eq('id', messageId)
      .select('*')
      .maybeSingle();

    return data ? mapMessage(data as Record<string, unknown>) : null;
  }

  const db = readLocalDb();
  const msg = db.messages.find((m) => m.id === messageId);
  if (!msg) return null;
  msg.content = patch.content;
  msg.status = patch.status;
  msg.prompt_tokens = patch.promptTokens ?? null;
  msg.completion_tokens = patch.completionTokens ?? null;
  msg.duration_ms = patch.durationMs ?? null;
  if (patch.metadata) {
    msg.metadata = { ...msg.metadata, ...patch.metadata };
  }
  writeLocalDb(db);
  return msg;
}

export async function editUserMessage(
  ctx: AuthenticatedContext,
  messageId: string,
  content: string,
  truncateAfter: boolean,
): Promise<MessageRecord> {
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data: existing } = await ctx.supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .maybeSingle();

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Message not found.', 404);
    }
    await getConversation(ctx, String(existing.conversation_id));

    const { data, error } = await ctx.supabase
      .from('messages')
      .update({ content, edited_at: now })
      .eq('id', messageId)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('INTERNAL_ERROR', error?.message ?? 'Failed to edit message.', 500);
    }

    if (truncateAfter) {
      await ctx.supabase
        .from('messages')
        .delete()
        .eq('conversation_id', String(existing.conversation_id))
        .gt('created_at', String(existing.created_at));
    }

    return mapMessage(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const msg = db.messages.find((m) => m.id === messageId);
  if (!msg) throw new AppError('NOT_FOUND', 'Message not found.', 404);
  await getConversation(ctx, msg.conversation_id);
  msg.content = content;
  msg.edited_at = now;

  if (truncateAfter) {
    db.messages = db.messages.filter(
      (m) => !(m.conversation_id === msg.conversation_id && m.created_at > msg.created_at),
    );
  }
  writeLocalDb(db);
  return msg;
}

export async function deleteMessageAndSubsequent(
  ctx: AuthenticatedContext,
  messageId: string,
): Promise<void> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data: existing } = await ctx.supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .maybeSingle();
    if (!existing) return;
    await getConversation(ctx, String(existing.conversation_id));
    await ctx.supabase
      .from('messages')
      .delete()
      .eq('conversation_id', String(existing.conversation_id))
      .gte('created_at', String(existing.created_at));
    return;
  }

  const db = readLocalDb();
  const msg = db.messages.find((m) => m.id === messageId);
  if (!msg) return;
  await getConversation(ctx, msg.conversation_id);
  db.messages = db.messages.filter(
    (m) => !(m.conversation_id === msg.conversation_id && m.created_at >= msg.created_at),
  );
  writeLocalDb(db);
}

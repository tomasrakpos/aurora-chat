import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import { ensureUserBootstrapped } from '@/server/users/user.service';
import type { Workspace } from '@/types/domain';

function mapWorkspace(row: Record<string, unknown>): Workspace {
  return {
    id: String(row.id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    owner_id: String(row.owner_id),
    default_provider_id: row.default_provider_id ? String(row.default_provider_id) : null,
    default_model: row.default_model ? String(row.default_model) : null,
    color: row.color ? String(row.color) : '#8B8B93',
    settings: (row.settings as Record<string, unknown>) ?? {},
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listWorkspaces(ctx: AuthenticatedContext): Promise<Workspace[]> {
  const { workspaces } = await ensureUserBootstrapped(ctx);
  return workspaces;
}

export async function assertWorkspaceAccess(
  ctx: AuthenticatedContext,
  workspaceId: string,
): Promise<Workspace> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('workspaces')
      .select('*')
      .eq('id', workspaceId)
      .maybeSingle();
    if (error || !data) {
      throw new AppError('NOT_FOUND', 'Workspace not found or access denied.', 404);
    }
    return mapWorkspace(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  const isMember =
    ws.owner_id === ctx.userId ||
    db.workspace_members.some((m) => m.workspace_id === workspaceId && m.user_id === ctx.userId);
  if (!isMember) {
    throw new AppError('FORBIDDEN', 'You do not have access to this workspace.', 403);
  }
  return ws;
}

export async function createWorkspace(
  ctx: AuthenticatedContext,
  input: {
    name: string;
    description?: string | null;
    defaultProviderId?: string | null;
    defaultModel?: string | null;
    color?: string;
    settings?: Record<string, unknown>;
  },
): Promise<Workspace> {
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('workspaces')
      .insert({
        name: input.name,
        description: input.description ?? null,
        owner_id: ctx.userId,
        default_provider_id: input.defaultProviderId ?? null,
        default_model: input.defaultModel ?? null,
        color: input.color ?? '#8B8B93',
        settings: input.settings ?? {},
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to create workspace.', 400);
    }

    await ctx.supabase.from('workspace_members').upsert({
      workspace_id: data.id,
      user_id: ctx.userId,
      role: 'owner',
    });

    return mapWorkspace(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const ws: Workspace = {
    id: crypto.randomUUID(),
    name: input.name,
    description: input.description ?? null,
    owner_id: ctx.userId,
    default_provider_id: input.defaultProviderId ?? null,
    default_model: input.defaultModel ?? null,
    color: input.color ?? '#8B8B93',
    settings: input.settings ?? {},
    created_at: now,
    updated_at: now,
  };
  db.workspaces.push(ws);
  db.workspace_members.push({
    workspace_id: ws.id,
    user_id: ctx.userId,
    role: 'owner',
    joined_at: now,
  });
  writeLocalDb(db);
  return ws;
}

export async function updateWorkspace(
  ctx: AuthenticatedContext,
  workspaceId: string,
  input: {
    name?: string;
    description?: string | null;
    defaultProviderId?: string | null;
    defaultModel?: string | null;
    color?: string;
    settings?: Record<string, unknown>;
  },
): Promise<Workspace> {
  await assertWorkspaceAccess(ctx, workspaceId);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = { updated_at: now };
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (input.defaultProviderId !== undefined) patch.default_provider_id = input.defaultProviderId;
    if (input.defaultModel !== undefined) patch.default_model = input.defaultModel;
    if (input.color !== undefined) patch.color = input.color;
    if (input.settings !== undefined) patch.settings = input.settings;

    const { data, error } = await ctx.supabase
      .from('workspaces')
      .update(patch)
      .eq('id', workspaceId)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to update workspace.', 400);
    }
    return mapWorkspace(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  if (input.name !== undefined) ws.name = input.name;
  if (input.description !== undefined) ws.description = input.description;
  if (input.defaultProviderId !== undefined) ws.default_provider_id = input.defaultProviderId;
  if (input.defaultModel !== undefined) ws.default_model = input.defaultModel;
  if (input.color !== undefined) ws.color = input.color;
  if (input.settings !== undefined) ws.settings = input.settings;
  ws.updated_at = now;
  writeLocalDb(db);
  return ws;
}

export async function deleteWorkspace(
  ctx: AuthenticatedContext,
  workspaceId: string,
): Promise<void> {
  const existing = await listWorkspaces(ctx);
  const target = existing.find((w) => w.id === workspaceId);
  if (!target) {
    throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  }
  if (target.owner_id !== ctx.userId) {
    throw new AppError('FORBIDDEN', 'Only the workspace owner can delete a workspace.', 403);
  }
  if (existing.length <= 1) {
    throw new AppError('CONFLICT', 'Cannot delete your only remaining workspace.', 409);
  }

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { error } = await ctx.supabase.from('workspaces').delete().eq('id', workspaceId);
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return;
  }

  const db = readLocalDb();
  const convIds = new Set(
    db.conversations.filter((c) => c.workspace_id === workspaceId).map((c) => c.id),
  );
  db.messages = db.messages.filter((m) => !convIds.has(m.conversation_id));
  db.conversations = db.conversations.filter((c) => c.workspace_id !== workspaceId);
  db.workspace_members = db.workspace_members.filter((m) => m.workspace_id !== workspaceId);
  db.workspaces = db.workspaces.filter((w) => w.id !== workspaceId);
  writeLocalDb(db);
}

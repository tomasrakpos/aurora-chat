import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { PROVIDER_CATALOG } from '@/server/providers/catalog';
import {
  buildProviderConnectionConfig,
  getProvider,
  listProviders,
  updateProviderHealthStatus,
} from '@/server/providers/provider.service';
import { resolveProviderAdapter } from '@/server/ai/router';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { ModelRecord, ProviderType } from '@/types/domain';

function mapModelRow(row: Record<string, unknown>): ModelRecord {
  return {
    id: String(row.id),
    provider_id: String(row.provider_id),
    model_id: String(row.model_id),
    name: row.name ? String(row.name) : String(row.model_id),
    description: row.description ? String(row.description) : null,
    context_window: typeof row.context_window === 'number' ? row.context_window : null,
    is_custom: Boolean(row.is_custom),
    is_free: Boolean(row.is_free),
    is_enabled: Boolean(row.is_enabled),
    capabilities: (row.capabilities as ModelRecord['capabilities']) ?? {},
    created_at: String(row.created_at),
  };
}

export async function seedInitialModelsForProvider(
  ctx: AuthenticatedContext,
  providerId: string,
  type: ProviderType,
  defaultModel: string | null,
  customModelId: string | null,
): Promise<void> {
  const blueprint = PROVIDER_CATALOG[type];
  const entries = [...blueprint.seededModels];

  for (const extra of [defaultModel, customModelId]) {
    if (extra && !entries.some((e) => e.modelId === extra)) {
      entries.unshift({
        modelId: extra,
        name: extra,
        contextWindow: 128000,
        isFree: type === 'ollama' || extra.endsWith(':free'),
      });
    }
  }

  if (entries.length === 0) return;
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const payload = entries.map((e) => ({
      provider_id: providerId,
      model_id: e.modelId,
      name: e.name,
      context_window: e.contextWindow ?? null,
      is_custom: e.modelId === customModelId,
      is_free: Boolean(e.isFree),
      is_enabled: true,
      capabilities: {
        streaming: true,
        vision: Boolean(e.vision),
        inputCostPer1M: e.inputCostPer1M,
        outputCostPer1M: e.outputCostPer1M,
      },
    }));
    await ctx.supabase
      .from('models')
      .upsert(payload, { onConflict: 'provider_id,model_id', ignoreDuplicates: true });
    return;
  }

  const db = readLocalDb();
  for (const e of entries) {
    const exists = db.models.some(
      (m) => m.provider_id === providerId && m.model_id === e.modelId,
    );
    if (!exists) {
      db.models.push({
        id: crypto.randomUUID(),
        provider_id: providerId,
        model_id: e.modelId,
        name: e.name,
        description: null,
        context_window: e.contextWindow ?? null,
        is_custom: e.modelId === customModelId,
        is_free: Boolean(e.isFree),
        is_enabled: true,
        capabilities: {
          streaming: true,
          vision: Boolean(e.vision),
          inputCostPer1M: e.inputCostPer1M,
          outputCostPer1M: e.outputCostPer1M,
        },
        created_at: now,
      });
    }
  }
  writeLocalDb(db);
}

export async function listModelsForUser(ctx: AuthenticatedContext): Promise<ModelRecord[]> {
  const providers = await listProviders(ctx);
  if (providers.length === 0) return [];
  const providerIds = providers.map((p) => p.id);

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('models')
      .select('*')
      .in('provider_id', providerIds)
      .order('is_free', { ascending: false })
      .order('model_id', { ascending: true });
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return (data ?? []).map((r) => mapModelRow(r as Record<string, unknown>));
  }

  const idSet = new Set(providerIds);
  const db = readLocalDb();
  return db.models.filter((m) => idSet.has(m.provider_id));
}

export async function listModelsForProvider(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<ModelRecord[]> {
  await getProvider(ctx, providerId);
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('models')
      .select('*')
      .eq('provider_id', providerId)
      .order('is_free', { ascending: false })
      .order('model_id', { ascending: true });
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return (data ?? []).map((r) => mapModelRow(r as Record<string, unknown>));
  }
  const db = readLocalDb();
  return db.models.filter((m) => m.provider_id === providerId);
}

export async function discoverAndSyncProviderModels(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<{ models: ModelRecord[]; discoveredCount: number }> {
  const provider = await getProvider(ctx, providerId);
  const config = await buildProviderConnectionConfig(ctx, provider);
  const adapter = resolveProviderAdapter(provider.type);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const discovered = await adapter.discoverModels(config, controller.signal);
    await updateProviderHealthStatus(ctx, providerId, 'operational', null);

    if (discovered.length === 0) {
      const current = await listModelsForProvider(ctx, providerId);
      return { models: current, discoveredCount: 0 };
    }

    const existing = await listModelsForProvider(ctx, providerId);
    const existingMap = new Map(existing.map((m) => [m.model_id, m]));
    const now = new Date().toISOString();

    const hasFreeModels = discovered.some((d) => d.isFree);

    if (ctx.mode === 'supabase' && ctx.supabase) {
      const upserts = discovered.map((d, idx) => {
        const prev = existingMap.get(d.modelId);
        const defaultEnabled =
          prev !== undefined
            ? prev.is_enabled
            : d.modelId === provider.default_model
              ? true
              : hasFreeModels
                ? Boolean(d.isFree)
                : idx < 25;

        return {
          provider_id: providerId,
          model_id: d.modelId,
          name: d.name || d.modelId,
          description: d.description ?? prev?.description ?? null,
          context_window: d.contextWindow ?? prev?.context_window ?? null,
          is_custom: prev?.is_custom ?? false,
          is_free: Boolean(d.isFree),
          is_enabled: defaultEnabled,
          capabilities: {
            streaming: true,
            vision: Boolean(d.vision),
            inputCostPer1M: d.inputCostPer1M,
            outputCostPer1M: d.outputCostPer1M,
          },
        };
      });

      const { error } = await ctx.supabase
        .from('models')
        .upsert(upserts, { onConflict: 'provider_id,model_id' });
      if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    } else {
      const db = readLocalDb();
      discovered.forEach((d, idx) => {
        const prev = db.models.find(
          (m) => m.provider_id === providerId && m.model_id === d.modelId,
        );
        if (prev) {
          prev.name = d.name || d.modelId;
          prev.context_window = d.contextWindow ?? prev.context_window;
          prev.is_free = Boolean(d.isFree);
        } else {
          db.models.push({
            id: crypto.randomUUID(),
            provider_id: providerId,
            model_id: d.modelId,
            name: d.name || d.modelId,
            description: d.description ?? null,
            context_window: d.contextWindow ?? null,
            is_custom: false,
            is_free: Boolean(d.isFree),
            is_enabled:
              d.modelId === provider.default_model
                ? true
                : hasFreeModels
                  ? Boolean(d.isFree)
                  : idx < 25,
            capabilities: {
              streaming: true,
              vision: Boolean(d.vision),
              inputCostPer1M: d.inputCostPer1M,
              outputCostPer1M: d.outputCostPer1M,
            },
            created_at: now,
          });
        }
      });
      writeLocalDb(db);
    }

    const updated = await listModelsForProvider(ctx, providerId);
    return { models: updated, discoveredCount: discovered.length };
  } finally {
    clearTimeout(timeout);
  }
}

export async function addCustomModel(
  ctx: AuthenticatedContext,
  providerId: string,
  input: {
    modelId: string;
    name?: string | null;
    description?: string | null;
    contextWindow?: number | null;
    isFree?: boolean;
    isEnabled?: boolean;
  },
): Promise<ModelRecord> {
  await getProvider(ctx, providerId);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('models')
      .upsert(
        {
          provider_id: providerId,
          model_id: input.modelId.trim(),
          name: input.name?.trim() || input.modelId.trim(),
          description: input.description?.trim() || null,
          context_window: input.contextWindow ?? null,
          is_custom: true,
          is_free: input.isFree ?? false,
          is_enabled: input.isEnabled ?? true,
          capabilities: { streaming: true },
        },
        { onConflict: 'provider_id,model_id' },
      )
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to add custom model.', 400);
    }
    return mapModelRow(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const existing = db.models.find(
    (m) => m.provider_id === providerId && m.model_id === input.modelId.trim(),
  );
  if (existing) {
    existing.name = input.name?.trim() || input.modelId.trim();
    existing.description = input.description?.trim() || null;
    existing.context_window = input.contextWindow ?? null;
    existing.is_custom = true;
    existing.is_enabled = input.isEnabled ?? true;
    writeLocalDb(db);
    return existing;
  }

  const created: ModelRecord = {
    id: crypto.randomUUID(),
    provider_id: providerId,
    model_id: input.modelId.trim(),
    name: input.name?.trim() || input.modelId.trim(),
    description: input.description?.trim() || null,
    context_window: input.contextWindow ?? null,
    is_custom: true,
    is_free: input.isFree ?? false,
    is_enabled: input.isEnabled ?? true,
    capabilities: { streaming: true },
    created_at: now,
  };
  db.models.push(created);
  writeLocalDb(db);
  return created;
}

export async function updateModelRecord(
  ctx: AuthenticatedContext,
  id: string,
  input: { isEnabled?: boolean; name?: string | null; description?: string | null },
): Promise<ModelRecord> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = {};
    if (input.isEnabled !== undefined) patch.is_enabled = input.isEnabled;
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;

    const { data, error } = await ctx.supabase
      .from('models')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('NOT_FOUND', error?.message ?? 'Model not found.', 404);
    }
    return mapModelRow(data as Record<string, unknown>);
  }

  const db = readLocalDb();
  const model = db.models.find((m) => m.id === id);
  if (!model) throw new AppError('NOT_FOUND', 'Model not found.', 404);
  await getProvider(ctx, model.provider_id);
  if (input.isEnabled !== undefined) model.is_enabled = input.isEnabled;
  if (input.name !== undefined) model.name = input.name;
  if (input.description !== undefined) model.description = input.description;
  writeLocalDb(db);
  return model;
}

export async function deleteModelRecord(ctx: AuthenticatedContext, id: string): Promise<void> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { error } = await ctx.supabase.from('models').delete().eq('id', id);
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    return;
  }

  const db = readLocalDb();
  const model = db.models.find((m) => m.id === id);
  if (!model) return;
  await getProvider(ctx, model.provider_id);
  db.models = db.models.filter((m) => m.id !== id);
  writeLocalDb(db);
}

import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError, sanitizeErrorMessage } from '@/server/errors/app-error';
import { PROVIDER_CATALOG } from '@/server/providers/catalog';
import {
  deleteProviderCredential,
  getCredentialSummariesForProviders,
  resolveDecryptedApiKey,
  saveProviderCredential,
} from '@/server/credentials/credential.service';
import { validateExternalProviderUrl } from '@/server/security/ssrf';
import { recordAuditLog } from '@/server/security/audit';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import { resolveProviderAdapter } from '@/server/ai/router';
import { seedInitialModelsForProvider } from '@/server/models/model.service';
import type { ProviderConnectionStatus, ProviderRecord, ProviderType } from '@/types/domain';
import type { ProviderConnectionConfig } from '@/server/ai/types';

function mapProviderRow(
  row: Record<string, unknown>,
  cred?: { hasCredentials: boolean; keyHint: string | null; credentialValid: boolean },
): ProviderRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    type: row.type as ProviderType,
    base_url: row.base_url ? String(row.base_url) : null,
    api_endpoint: row.api_endpoint ? String(row.api_endpoint) : null,
    default_model: row.default_model ? String(row.default_model) : null,
    custom_model_id: row.custom_model_id ? String(row.custom_model_id) : null,
    organization_id: row.organization_id ? String(row.organization_id) : null,
    project_id: row.project_id ? String(row.project_id) : null,
    custom_headers: (row.custom_headers as Record<string, string>) ?? {},
    description: row.description ? String(row.description) : null,
    is_enabled: Boolean(row.is_enabled),
    status: (row.status as ProviderConnectionStatus) ?? 'unknown',
    last_tested_at: row.last_tested_at ? String(row.last_tested_at) : null,
    last_error: row.last_error ? String(row.last_error) : null,
    has_credentials: cred?.hasCredentials ?? false,
    key_hint: cred?.keyHint ?? null,
    credential_valid: cred?.credentialValid ?? false,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listProviders(ctx: AuthenticatedContext): Promise<ProviderRecord[]> {
  let rows: Array<Record<string, unknown>> = [];

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('providers')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: true });
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
    rows = (data ?? []) as Array<Record<string, unknown>>;
  } else {
    const db = readLocalDb();
    rows = db.providers
      .filter((p) => p.user_id === ctx.userId)
      .map((p) => ({ ...p }));
  }

  // Provision optional environment default provider ONLY when valid env credentials exist
  if (
    rows.length === 0 &&
    process.env.DEFAULT_AI_PROVIDER_TYPE &&
    process.env.DEFAULT_AI_API_KEY
  ) {
    const envType = process.env.DEFAULT_AI_PROVIDER_TYPE as ProviderType;
    if (PROVIDER_CATALOG[envType]) {
      const created = await createProvider(ctx, {
        name: `${PROVIDER_CATALOG[envType].label} (Default)`,
        type: envType,
        apiKey: process.env.DEFAULT_AI_API_KEY,
        baseUrl: process.env.DEFAULT_AI_BASE_URL || PROVIDER_CATALOG[envType].defaultBaseUrl,
        defaultModel: process.env.DEFAULT_AI_MODEL || PROVIDER_CATALOG[envType].placeholderModel,
        isEnabled: true,
      });
      return [created];
    }
  }

  const ids = rows.map((r) => String(r.id));
  const creds = await getCredentialSummariesForProviders(ctx, ids);
  return rows.map((r) => mapProviderRow(r, creds[String(r.id)]));
}

export async function getProvider(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<ProviderRecord> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('providers')
      .select('*')
      .eq('id', providerId)
      .eq('user_id', ctx.userId)
      .maybeSingle();

    if (error || !data) {
      throw new AppError('NOT_FOUND', 'Provider not found or access denied.', 404);
    }
    const creds = await getCredentialSummariesForProviders(ctx, [providerId]);
    return mapProviderRow(data as Record<string, unknown>, creds[providerId]);
  }

  const db = readLocalDb();
  const row = db.providers.find((p) => p.id === providerId && p.user_id === ctx.userId);
  if (!row) throw new AppError('NOT_FOUND', 'Provider not found.', 404);
  const creds = await getCredentialSummariesForProviders(ctx, [providerId]);
  return mapProviderRow(row as unknown as Record<string, unknown>, creds[providerId]);
}

export async function createProvider(
  ctx: AuthenticatedContext,
  input: {
    name: string;
    type: ProviderType;
    apiKey?: string;
    baseUrl?: string | null;
    apiEndpoint?: string | null;
    defaultModel?: string | null;
    customModelId?: string | null;
    organizationId?: string | null;
    projectId?: string | null;
    customHeaders?: Record<string, string>;
    description?: string | null;
    isEnabled?: boolean;
  },
): Promise<ProviderRecord> {
  const blueprint = PROVIDER_CATALOG[input.type];
  const resolvedBaseUrl = (input.baseUrl?.trim() || blueprint.defaultBaseUrl).replace(/\/+$/, '');
  await validateExternalProviderUrl(resolvedBaseUrl);

  const defaultModel =
    input.defaultModel?.trim() ||
    input.customModelId?.trim() ||
    blueprint.placeholderModel ||
    null;

  const now = new Date().toISOString();
  let providerId = '';
  let rawRow: Record<string, unknown>;

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data, error } = await ctx.supabase
      .from('providers')
      .insert({
        user_id: ctx.userId,
        name: input.name.trim(),
        type: input.type,
        base_url: resolvedBaseUrl,
        api_endpoint: input.apiEndpoint?.trim() || null,
        default_model: defaultModel,
        custom_model_id: input.customModelId?.trim() || null,
        organization_id: input.organizationId?.trim() || null,
        project_id: input.projectId?.trim() || null,
        custom_headers: input.customHeaders ?? {},
        description: input.description?.trim() || null,
        is_enabled: input.isEnabled ?? true,
        status: 'unknown',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('VALIDATION_ERROR', error?.message ?? 'Failed to create provider.', 400);
    }
    providerId = String(data.id);
    rawRow = data as Record<string, unknown>;
  } else {
    const db = readLocalDb();
    providerId = crypto.randomUUID();
    const record = {
      id: providerId,
      user_id: ctx.userId,
      name: input.name.trim(),
      type: input.type,
      base_url: resolvedBaseUrl,
      api_endpoint: input.apiEndpoint?.trim() || null,
      default_model: defaultModel,
      custom_model_id: input.customModelId?.trim() || null,
      organization_id: input.organizationId?.trim() || null,
      project_id: input.projectId?.trim() || null,
      custom_headers: input.customHeaders ?? {},
      description: input.description?.trim() || null,
      is_enabled: input.isEnabled ?? true,
      status: 'unknown' as ProviderConnectionStatus,
      last_tested_at: null,
      last_error: null,
      created_at: now,
      updated_at: now,
    };
    db.providers.push(record);
    writeLocalDb(db);
    rawRow = record as unknown as Record<string, unknown>;
  }

  let credSummary = { hasCredentials: false, keyHint: null as string | null, credentialValid: false };
  if (input.apiKey && input.apiKey.trim()) {
    credSummary = await saveProviderCredential(ctx, providerId, input.apiKey.trim());
  }

  await seedInitialModelsForProvider(
    ctx,
    providerId,
    input.type,
    defaultModel,
    input.customModelId?.trim() || null,
  );

  await recordAuditLog(ctx, 'provider.created', providerId, {
    type: input.type,
    name: input.name,
  });

  return mapProviderRow(rawRow, credSummary);
}

export async function updateProvider(
  ctx: AuthenticatedContext,
  providerId: string,
  input: {
    name?: string;
    type?: ProviderType;
    apiKey?: string;
    clearApiKey?: boolean;
    baseUrl?: string | null;
    apiEndpoint?: string | null;
    defaultModel?: string | null;
    customModelId?: string | null;
    organizationId?: string | null;
    projectId?: string | null;
    customHeaders?: Record<string, string>;
    description?: string | null;
    isEnabled?: boolean;
  },
): Promise<ProviderRecord> {
  const existing = await getProvider(ctx, providerId);
  const nextType = input.type ?? existing.type;

  let nextBaseUrl = existing.base_url;
  if (input.baseUrl !== undefined) {
    nextBaseUrl = (input.baseUrl?.trim() || PROVIDER_CATALOG[nextType].defaultBaseUrl).replace(
      /\/+$/,
      '',
    );
    await validateExternalProviderUrl(nextBaseUrl);
  }

  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const patch: Record<string, unknown> = { updated_at: now };
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.type !== undefined) patch.type = input.type;
    if (input.baseUrl !== undefined) patch.base_url = nextBaseUrl;
    if (input.apiEndpoint !== undefined) patch.api_endpoint = input.apiEndpoint?.trim() || null;
    if (input.defaultModel !== undefined) patch.default_model = input.defaultModel?.trim() || null;
    if (input.customModelId !== undefined) patch.custom_model_id = input.customModelId?.trim() || null;
    if (input.organizationId !== undefined) patch.organization_id = input.organizationId?.trim() || null;
    if (input.projectId !== undefined) patch.project_id = input.projectId?.trim() || null;
    if (input.customHeaders !== undefined) patch.custom_headers = input.customHeaders;
    if (input.description !== undefined) patch.description = input.description?.trim() || null;
    if (input.isEnabled !== undefined) patch.is_enabled = input.isEnabled;

    const { error } = await ctx.supabase
      .from('providers')
      .update(patch)
      .eq('id', providerId)
      .eq('user_id', ctx.userId);
    if (error) throw new AppError('VALIDATION_ERROR', error.message, 400);
  } else {
    const db = readLocalDb();
    const row = db.providers.find((p) => p.id === providerId && p.user_id === ctx.userId);
    if (!row) throw new AppError('NOT_FOUND', 'Provider not found.', 404);
    if (input.name !== undefined) row.name = input.name.trim();
    if (input.type !== undefined) row.type = input.type;
    if (input.baseUrl !== undefined) row.base_url = nextBaseUrl;
    if (input.apiEndpoint !== undefined) row.api_endpoint = input.apiEndpoint?.trim() || null;
    if (input.defaultModel !== undefined) row.default_model = input.defaultModel?.trim() || null;
    if (input.customModelId !== undefined) row.custom_model_id = input.customModelId?.trim() || null;
    if (input.organizationId !== undefined) row.organization_id = input.organizationId?.trim() || null;
    if (input.projectId !== undefined) row.project_id = input.projectId?.trim() || null;
    if (input.customHeaders !== undefined) row.custom_headers = input.customHeaders;
    if (input.description !== undefined) row.description = input.description?.trim() || null;
    if (input.isEnabled !== undefined) row.is_enabled = input.isEnabled;
    row.updated_at = now;
    writeLocalDb(db);
  }

  if (input.clearApiKey) {
    await deleteProviderCredential(ctx, providerId);
  } else if (input.apiKey && input.apiKey.trim()) {
    await saveProviderCredential(ctx, providerId, input.apiKey.trim());
  }

  if (input.customModelId?.trim()) {
    await seedInitialModelsForProvider(ctx, providerId, nextType, null, input.customModelId.trim());
  }

  await recordAuditLog(ctx, 'provider.updated', providerId);
  return getProvider(ctx, providerId);
}

export async function updateProviderHealthStatus(
  ctx: AuthenticatedContext,
  providerId: string,
  status: ProviderConnectionStatus,
  lastError: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  if (ctx.mode === 'supabase' && ctx.supabase) {
    await ctx.supabase
      .from('providers')
      .update({
        status,
        last_tested_at: now,
        last_error: lastError,
        updated_at: now,
      })
      .eq('id', providerId)
      .eq('user_id', ctx.userId);
    return;
  }
  const db = readLocalDb();
  const row = db.providers.find((p) => p.id === providerId && p.user_id === ctx.userId);
  if (row) {
    row.status = status;
    row.last_tested_at = now;
    row.last_error = lastError;
    row.updated_at = now;
    writeLocalDb(db);
  }
}

export async function deleteProvider(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<void> {
  await getProvider(ctx, providerId);
  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { error } = await ctx.supabase
      .from('providers')
      .delete()
      .eq('id', providerId)
      .eq('user_id', ctx.userId);
    if (error) throw new AppError('INTERNAL_ERROR', error.message, 500);
  } else {
    const db = readLocalDb();
    delete db.provider_credentials[providerId];
    db.models = db.models.filter((m) => m.provider_id !== providerId);
    db.providers = db.providers.filter((p) => !(p.id === providerId && p.user_id === ctx.userId));
    writeLocalDb(db);
  }
  await recordAuditLog(ctx, 'provider.deleted', providerId);
}

export async function buildProviderConnectionConfig(
  ctx: AuthenticatedContext,
  provider: ProviderRecord,
): Promise<ProviderConnectionConfig> {
  const blueprint = PROVIDER_CATALOG[provider.type];
  const baseUrl = (provider.base_url || blueprint.defaultBaseUrl).replace(/\/+$/, '');
  await validateExternalProviderUrl(baseUrl, { resolveDns: true });

  const apiKey = await resolveDecryptedApiKey(ctx, provider.id);
  if (blueprint.requiresApiKey && !apiKey) {
    throw new AppError(
      'PROVIDER_NOT_CONFIGURED',
      `Provider "${provider.name}" requires an API key. Please add one in Provider Management.`,
      400,
    );
  }

  return {
    providerId: provider.id,
    providerName: provider.name,
    type: provider.type,
    apiKey,
    baseUrl,
    apiEndpoint: provider.api_endpoint,
    organizationId: provider.organization_id,
    projectId: provider.project_id,
    customHeaders: provider.custom_headers,
  };
}

export async function testProviderConnection(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  provider: ProviderRecord;
}> {
  const provider = await getProvider(ctx, providerId);
  await updateProviderHealthStatus(ctx, providerId, 'testing', null);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const config = await buildProviderConnectionConfig(ctx, provider);
    const adapter = resolveProviderAdapter(provider.type);
    const result = await adapter.testConnection(
      config,
      provider.default_model || provider.custom_model_id,
      controller.signal,
    );
    await updateProviderHealthStatus(ctx, providerId, 'operational', null);
    const updated = await getProvider(ctx, providerId);
    return {
      ok: true,
      latencyMs: result.latencyMs,
      message: result.message,
      provider: updated,
    };
  } catch (err) {
    const cleanMsg = sanitizeErrorMessage(err);
    await updateProviderHealthStatus(ctx, providerId, 'error', cleanMsg);
    const updated = await getProvider(ctx, providerId);
    return {
      ok: false,
      latencyMs: 0,
      message: cleanMsg,
      provider: updated,
    };
  } finally {
    clearTimeout(timeout);
  }
}

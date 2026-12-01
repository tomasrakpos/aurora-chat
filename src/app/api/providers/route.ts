import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { validateBaseUrl } from '@/lib/ssrf';
import { providerMeta } from '@/lib/providers/registry';
import { storeCredential, writeAuditLog } from '@/lib/credentials';
import { sanitizeCustomHeaders, classifyModelIdAsFree } from '@/lib/providers/adapters';

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(['openai', 'anthropic', 'gemini', 'openrouter', 'deepseek', 'groq', 'together', 'mistral', 'ollama', 'openai_compatible', 'custom']),
  base_url: z.string().max(500).nullable().optional(),
  api_key: z.string().max(500).nullable().optional(),
  default_model: z.string().trim().max(200).nullable().optional(),
  organization_id: z.string().trim().max(120).nullable().optional(),
  project_id: z.string().trim().max(120).nullable().optional(),
  custom_headers: z.record(z.string(), z.string()).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  custom_models: z.array(z.string().trim().min(1).max(200)).max(50).optional()
});

export async function GET() {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const { data: providers, error } = await supabase
    .from('providers')
    .select('id, name, type, base_url, default_model, organization_id, project_id, custom_headers, description, is_enabled, status, last_tested_at, last_error, created_at, updated_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });
  if (error) return handleRouteError(error);

  // Credential presence + fingerprint only — never the ciphertext or plaintext.
  const ids = (providers ?? []).map((p) => p.id);
  const { createAdminClient } = await import('@/lib/supabase/server');
  const admin = createAdminClient();
  const { data: credRows } = ids.length
    ? await admin.from('provider_credentials').select('provider_id, iv').in('provider_id', ids)
    : { data: [] };
  const credSet = new Set((credRows ?? []).map((r: any) => r.provider_id));

  const { data: models } = ids.length
    ? await supabase.from('models').select('id, provider_id, model_id, name, is_custom, is_free, is_enabled').in('provider_id', ids)
    : { data: [] };
  const modelsByProvider = new Map<string, any[]>();
  for (const m of models ?? []) {
    const list = modelsByProvider.get(m.provider_id) ?? [];
    list.push(m);
    modelsByProvider.set(m.provider_id, list);
  }

  return NextResponse.json({
    providers: (providers ?? []).map((p) => ({
      ...p,
      has_credential: credSet.has(p.id),
      models: modelsByProvider.get(p.id) ?? []
    }))
  });
}

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const rl = rateLimit(`providers:${user.id}`, 20, 60_000);
  if (!rl.ok) return jsonError('Too many requests — try again shortly', 429);

  try {
    const body = createSchema.parse(await request.json());
    const meta = providerMeta(body.type);

    const urlCheck = validateBaseUrl(body.base_url);
    if (!urlCheck.ok) return jsonError(urlCheck.error ?? 'Invalid Base URL', 400);
    if (meta.requiresBaseUrl && !urlCheck.normalized) {
      return jsonError(`${meta.label} requires a Base URL (e.g. https://your-endpoint/v1)`, 400);
    }
    if (!meta.allowNoKey && !body.api_key?.trim()) {
      return jsonError(`${meta.label} requires an API key`, 400);
    }

    const customHeaders = sanitizeCustomHeaders(body.custom_headers ?? {});

    const { data: provider, error } = await supabase
      .from('providers')
      .insert({
        user_id: user.id,
        name: body.name,
        type: body.type,
        base_url: urlCheck.normalized ?? meta.defaultBaseUrl,
        default_model: body.default_model ?? meta.defaultModels[0] ?? null,
        organization_id: body.organization_id ?? null,
        project_id: body.project_id ?? null,
        custom_headers: customHeaders,
        description: body.description ?? null
      })
      .select()
      .single();
    if (error) throw error;

    if (body.api_key?.trim()) {
      await storeCredential(provider.id, body.api_key.trim());
    }

    // Seed curated default models + any custom models the user typed.
    // Seeded defaults are classified like discovered models: genuinely-free
    // ones start enabled, paid ones start disabled. Manual custom models are
    // enabled (the user explicitly asked for them).
    const seeds = [
      ...meta.defaultModels.map((m) => {
        const isFree = classifyModelIdAsFree(m) || body.type === 'ollama';
        return { model_id: m, name: m, is_custom: false, is_free: isFree, is_enabled: isFree };
      }),
      ...(body.custom_models ?? []).map((m) => ({ model_id: m, name: m, is_custom: true, is_free: false, is_enabled: true }))
    ];
    if (seeds.length) {
      await supabase.from('models').upsert(
        seeds.map((s) => ({ ...s, provider_id: provider.id })),
        { onConflict: 'provider_id,model_id', ignoreDuplicates: true }
      );
    }

    await writeAuditLog(user.id, 'provider.created', provider.id, { type: provider.type });
    return NextResponse.json({ provider: { ...provider, api_key: undefined, has_credential: !!body.api_key?.trim() } }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

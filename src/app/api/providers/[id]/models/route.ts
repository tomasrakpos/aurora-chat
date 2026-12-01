import { NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireUser, handleRouteError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { loadCredential } from '@/lib/credentials';
import { buildModelsRequest, parseDiscoveredModels, parseHttpError } from '@/lib/providers/adapters';
import { providerMeta } from '@/lib/providers/registry';

export const dynamic = 'force-dynamic';

/** List models already stored for this provider. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;
  const { data, error } = await supabase
    .from('models')
    .select('*')
    .eq('provider_id', id)
    .order('is_custom', { ascending: true })
    .order('model_id');
  if (error) return handleRouteError(error);
  return NextResponse.json({ models: data ?? [] });
}

const addSchema = z.object({
  model_id: z.string().trim().min(1).max(200),
  name: z.string().trim().max(200).optional()
});

/** Add a custom model manually. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    raw = null;
  }

  // Mode 1: manual custom model { model_id }
  if (raw && typeof raw === 'object' && 'model_id' in (raw as any)) {
    try {
      const body = addSchema.parse(raw);
      const { data, error } = await supabase
        .from('models')
        .upsert(
          { provider_id: id, model_id: body.model_id, name: body.name ?? body.model_id, is_custom: true, is_enabled: true },
          { onConflict: 'provider_id,model_id' }
        )
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json({ model: data }, { status: 201 });
    } catch (err) {
      return handleRouteError(err);
    }
  }

  // Mode 2: live discovery (default, empty body)
  const rl = rateLimit(`provider-discover:${user.id}`, 10, 60_000);
  if (!rl.ok) return jsonError('Too many discovery requests — wait a moment', 429);

  const { data: provider } = await supabase.from('providers').select('*').eq('id', id).maybeSingle();
  if (!provider) return jsonError('Provider not found', 404);

  const meta = providerMeta(provider.type);
  if (!meta.modelsPath) {
    return jsonError('This provider type does not support model discovery. Add models manually instead.', 400);
  }

  try {
    const apiKey = await loadCredential(id);
    const req = buildModelsRequest(provider, apiKey);
    if (!req) return jsonError('Model discovery is not supported for this provider', 400);

    const res = await fetch(req.url, { headers: req.headers, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(parseHttpError(res.status, text));
    }
    const json = await res.json().catch(() => null);
    const discovered = parseDiscoveredModels(meta.family, json, provider.type);
    if (discovered.length === 0) return jsonError('Provider returned an empty model list', 502);

    const slice = discovered.slice(0, 300);

    // Preserve the user's manual enable/disable choices for already-known
    // models; only brand-new models get the "paid starts disabled" default.
    const { data: existingRows } = await supabase
      .from('models')
      .select('model_id, is_enabled, capabilities')
      .eq('provider_id', id);
    const existingByModelId = new Map((existingRows ?? []).map((r) => [r.model_id as string, r]));

    const rows = slice.map((d) => {
      const existing = existingByModelId.get(d.id);
      const priorCaps = (existing?.capabilities ?? {}) as Record<string, unknown>;
      return {
        provider_id: id,
        model_id: d.id,
        name: d.id,
        is_custom: false,
        is_free: d.isFree,
        is_enabled: existing ? (existing.is_enabled as boolean) : d.isFree,
        capabilities: {
          ...priorCaps,
          ...(d.pricing ? { pricing: d.pricing, pricing_source: d.source } : { pricing_source: d.source }),
          free_detection: d.source
        }
      };
    });
    const { error: upsertError } = await supabase
      .from('models')
      .upsert(rows, { onConflict: 'provider_id,model_id' });
    if (upsertError) throw upsertError;

    const freeCount = slice.filter((d) => d.isFree).length;
    const { data: models } = await supabase.from('models').select('*').eq('provider_id', id).order('model_id');
    return NextResponse.json({ discovered: slice.length, free: freeCount, models: models ?? [] });
  } catch (err) {
    return jsonError(`Discovery failed: ${(err as Error).message}`, 502);
  }
}

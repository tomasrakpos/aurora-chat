import { NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireUser, handleRouteError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { loadCredential } from '@/lib/credentials';
import { buildModelsRequest, parseHttpError, parseModelsResponse } from '@/lib/providers/adapters';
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
          { provider_id: id, model_id: body.model_id, name: body.name ?? body.model_id, is_custom: true },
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
    const ids = parseModelsResponse(meta.family, json);
    if (ids.length === 0) return jsonError('Provider returned an empty model list', 502);

    const rows = ids.slice(0, 300).map((modelId) => ({
      provider_id: id,
      model_id: modelId,
      name: modelId,
      is_custom: false
    }));
    const { error: upsertError } = await supabase
      .from('models')
      .upsert(rows, { onConflict: 'provider_id,model_id', ignoreDuplicates: true });
    if (upsertError) throw upsertError;

    const { data: models } = await supabase.from('models').select('*').eq('provider_id', id).order('model_id');
    return NextResponse.json({ discovered: ids.length, models: models ?? [] });
  } catch (err) {
    return jsonError(`Discovery failed: ${(err as Error).message}`, 502);
  }
}

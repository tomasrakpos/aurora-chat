import { NextResponse } from 'next/server';
import { requireUser, jsonError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { loadCredential, writeAuditLog } from '@/lib/credentials';
import { buildModelsRequest, parseHttpError, parseModelsResponse } from '@/lib/providers/adapters';
import { providerMeta } from '@/lib/providers/registry';

export const dynamic = 'force-dynamic';

/** Test the provider connection with a real authenticated request — never simulated. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const rl = rateLimit(`provider-test:${user.id}`, 15, 60_000);
  if (!rl.ok) return jsonError('Too many connection tests — wait a moment', 429);

  const { data: provider } = await supabase.from('providers').select('*').eq('id', id).maybeSingle();
  if (!provider) return jsonError('Provider not found', 404);

  await supabase.from('providers').update({ status: 'testing' }).eq('id', id);

  const started = Date.now();
  let ok = false;
  let errorMsg: string | null = null;
  let modelCount: number | null = null;

  try {
    const apiKey = await loadCredential(id);
    const meta = providerMeta(provider.type);

    const req = buildModelsRequest(provider, apiKey);
    if (req) {
      const res = await fetch(req.url, {
        method: 'GET',
        headers: req.headers,
        signal: AbortSignal.timeout(15_000)
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(parseHttpError(res.status, text));
      }
      const json = await res.json().catch(() => null);
      modelCount = parseModelsResponse(meta.family, json).length;
      ok = true;
    } else {
      // Provider without a models endpoint: do a minimal real chat completion.
      const model = provider.default_model;
      if (!model) throw new Error('Set a default model to test this provider');
      const { completeChat } = await import('@/lib/routing');
      await completeChat({
        provider,
        apiKey,
        model,
        messages: [{ role: 'user', content: 'Reply with the single word: ok' }],
        maxTokens: 4,
        temperature: 0
      });
      ok = true;
    }
  } catch (err) {
    errorMsg = (err as Error).message;
    ok = false;
  }

  const latencyMs = Date.now() - started;

  await supabase
    .from('providers')
    .update({
      status: ok ? 'operational' : 'error',
      last_error: ok ? null : (errorMsg ?? 'Unknown error').slice(0, 500),
      last_tested_at: new Date().toISOString()
    })
    .eq('id', id);

  await writeAuditLog(user.id, 'provider.tested', id, { ok, latency_ms: latencyMs });

  return NextResponse.json({ ok, latency_ms: latencyMs, error: ok ? null : errorMsg, models_found: modelCount });
}

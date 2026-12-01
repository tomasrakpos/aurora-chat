import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { validateBaseUrl } from '@/lib/ssrf';
import { providerMeta } from '@/lib/providers/registry';
import { deleteCredential, storeCredential, writeAuditLog } from '@/lib/credentials';
import { sanitizeCustomHeaders } from '@/lib/providers/adapters';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  base_url: z.string().max(500).nullable().optional(),
  api_key: z.string().max(500).nullable().optional(), // undefined = keep, null = delete, string = replace
  default_model: z.string().trim().max(200).nullable().optional(),
  organization_id: z.string().trim().max(120).nullable().optional(),
  project_id: z.string().trim().max(120).nullable().optional(),
  custom_headers: z.record(z.string(), z.string()).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  is_enabled: z.boolean().optional()
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const rl = rateLimit(`providers:${user.id}`, 30, 60_000);
  if (!rl.ok) return jsonError('Too many requests — try again shortly', 429);

  try {
    const body = patchSchema.parse(await request.json());

    const { data: existing } = await supabase.from('providers').select('*').eq('id', id).maybeSingle();
    if (!existing) return jsonError('Provider not found', 404);

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.organization_id !== undefined) updates.organization_id = body.organization_id;
    if (body.project_id !== undefined) updates.project_id = body.project_id;
    if (body.default_model !== undefined) updates.default_model = body.default_model;
    if (body.is_enabled !== undefined) updates.is_enabled = body.is_enabled;
    if (body.custom_headers !== undefined) updates.custom_headers = sanitizeCustomHeaders(body.custom_headers ?? {});

    if (body.base_url !== undefined) {
      const urlCheck = validateBaseUrl(body.base_url);
      if (!urlCheck.ok) return jsonError(urlCheck.error ?? 'Invalid Base URL', 400);
      const meta = providerMeta(existing.type);
      updates.base_url = urlCheck.normalized ?? meta.defaultBaseUrl;
      updates.status = 'unknown';
    }

    const { data: provider, error } = await supabase
      .from('providers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;

    // Credential changes
    if (body.api_key === null) {
      await deleteCredential(id);
      await writeAuditLog(user.id, 'provider.credential_deleted', id);
    } else if (typeof body.api_key === 'string' && body.api_key.trim()) {
      await storeCredential(id, body.api_key.trim());
      await supabase.from('providers').update({ status: 'unknown' }).eq('id', id);
      await writeAuditLog(user.id, 'provider.credential_updated', id);
    }

    return NextResponse.json({ provider });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  await deleteCredential(id);
  const { error } = await supabase.from('providers').delete().eq('id', id);
  if (error) return handleRouteError(error);
  await writeAuditLog(user.id, 'provider.deleted', id);
  return NextResponse.json({ ok: true });
}

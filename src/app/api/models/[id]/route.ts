import { NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireUser, handleRouteError } from '@/lib/api';

const patchSchema = z
  .object({
    is_enabled: z.boolean().optional(),
    is_free: z.boolean().optional()
  })
  .refine((v) => v.is_enabled !== undefined || v.is_free !== undefined, {
    message: 'Provide is_enabled and/or is_free'
  });

/** Toggle a single model (enable/disable, or override the free/paid verdict). */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  let body: z.infer<typeof patchSchema>;
  try {
    body = patchSchema.parse(await request.json());
  } catch (err) {
    return handleRouteError(err);
  }

  const patch: Record<string, boolean> = {};
  if (body.is_enabled !== undefined) patch.is_enabled = body.is_enabled;
  if (body.is_free !== undefined) patch.is_free = body.is_free;

  const { data, error } = await supabase
    .from('models')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) return handleRouteError(error);
  if (!data) return jsonError('Model not found', 404);
  return NextResponse.json({ model: data });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;
  const { error } = await supabase.from('models').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

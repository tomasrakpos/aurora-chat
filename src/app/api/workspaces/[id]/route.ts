import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  default_provider_id: z.string().uuid().nullable().optional(),
  default_model: z.string().max(200).nullable().optional()
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  try {
    const body = patchSchema.parse(await request.json());
    const { data, error } = await supabase
      .from('workspaces')
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) return handleRouteError(error);
    if (!data) return jsonError('Workspace not found', 404);
    return NextResponse.json({ workspace: data });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  // Only the owner may delete a workspace (also enforced by RLS).
  const { data: ws } = await supabase.from('workspaces').select('owner_id').eq('id', id).maybeSingle();
  if (!ws) return jsonError('Workspace not found', 404);
  if (ws.owner_id !== user.id) return jsonError('Only the workspace owner can delete it', 403);

  const { error } = await supabase.from('workspaces').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

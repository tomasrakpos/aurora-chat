import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

const patchSchema = z.object({
  content: z.string().trim().min(1).max(32_000).optional(),
  status: z.enum(['error', 'complete']).optional()
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  try {
    const body = patchSchema.parse(await request.json());
    const { data, error } = await supabase
      .from('messages')
      .update({ ...body })
      .eq('id', id)
      .select()
      .single();
    if (error) return handleRouteError(error);
    if (!data) return jsonError('Message not found', 404);
    return NextResponse.json({ message: data });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;
  const { error } = await supabase.from('messages').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from 'next/server';
import { requireUser, handleRouteError } from '@/lib/api';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;
  const { error } = await supabase.from('models').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

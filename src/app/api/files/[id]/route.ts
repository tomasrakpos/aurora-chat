import { NextResponse } from 'next/server';
import { jsonError, requireUser } from '@/lib/api';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data: file } = await supabase.from('files').select('id, storage_path').eq('id', id).maybeSingle();
  if (!file) return jsonError('File not found', 404);

  await supabase.storage.from('workspace-files').remove([file.storage_path]);
  const { error } = await supabase.from('files').delete().eq('id', id);
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ ok: true });
}

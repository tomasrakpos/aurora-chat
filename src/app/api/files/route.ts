import { NextResponse } from 'next/server';
import { requireUser, jsonError, handleRouteError } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { extractText, validateUpload } from '@/lib/files';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const url = new URL(request.url);
  const conversationId = url.searchParams.get('conversation_id');

  let query = supabase
    .from('files')
    .select('id, name, mime_type, size_bytes, created_at, conversation_id, workspace_id, extracted_text')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (conversationId) query = query.eq('conversation_id', conversationId);

  const { data, error } = await query;
  if (error) return handleRouteError(error);
  // Never return the extracted text to the client in lists — just whether it exists.
  const files = (data ?? []).map((f) => ({ ...f, extracted_text: undefined, has_text: !!f.extracted_text }));
  return NextResponse.json({ files });
}

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const rl = rateLimit(`files:${user.id}`, 20, 60_000);
  if (!rl.ok) return jsonError('Too many uploads — wait a moment', 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError('Expected multipart/form-data', 400);
  }

  const file = form.get('file');
  if (!(file instanceof File)) return jsonError('No file provided (field "file")', 400);

  const workspaceId = (form.get('workspace_id') as string) || null;
  const conversationId = (form.get('conversation_id') as string) || null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const check = validateUpload(file.name, file.type, buffer.byteLength);
  if (!check.ok) return jsonError(check.error, 400);

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from('workspace-files')
    .upload(path, buffer, { contentType: file.type || 'application/octet-stream', upsert: false });
  if (uploadError) return jsonError(`Storage upload failed: ${uploadError.message}`, 500);

  const extracted = await extractText(buffer, file.type, file.name);

  const { data: row, error: insertError } = await supabase
    .from('files')
    .insert({
      user_id: user.id,
      workspace_id: workspaceId,
      conversation_id: conversationId,
      name: file.name,
      mime_type: file.type || 'application/octet-stream',
      size_bytes: buffer.byteLength,
      storage_path: path,
      extracted_text: extracted
    })
    .select('id, name, mime_type, size_bytes, created_at')
    .single();
  if (insertError) return jsonError(insertError.message, 500);

  return NextResponse.json({ file: { ...row, has_text: !!extracted } }, { status: 201 });
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional(),
  agent_id: z.string().uuid().nullable().optional()
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get('limit') ?? '100') || 100, 200);
  const before = url.searchParams.get('before'); // ISO timestamp cursor

  const { data: conversation, error: convError } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (convError) return handleRouteError(convError);
  if (!conversation) return jsonError('Conversation not found', 404);

  // Hygiene: any streaming placeholder left over from an interrupted run is stale.
  const staleBefore = new Date(Date.now() - 5 * 60_000).toISOString();
  await supabase
    .from('messages')
    .update({ status: 'error' })
    .eq('conversation_id', id)
    .eq('status', 'streaming')
    .lt('created_at', staleBefore);

  let messageQuery = supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (before) messageQuery = messageQuery.lt('created_at', before);

  const { data: messages, error: msgError } = await messageQuery;
  if (msgError) return handleRouteError(msgError);

  return NextResponse.json({ conversation, messages: messages ?? [] });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  try {
    const body = patchSchema.parse(await request.json());
    const { data, error } = await supabase
      .from('conversations')
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) return handleRouteError(error);
    if (!data) return jsonError('Conversation not found', 404);
    return NextResponse.json({ conversation: data });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { error } = await supabase.from('conversations').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

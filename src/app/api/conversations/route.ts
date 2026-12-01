import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

export async function GET(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const url = new URL(request.url);
  const workspaceId = url.searchParams.get('workspace_id');
  const search = url.searchParams.get('search')?.trim().toLowerCase();
  const archived = url.searchParams.get('archived') === 'true';

  let query = supabase
    .from('conversations')
    .select('id, workspace_id, title, agent_id, pinned, archived, created_by, created_at, updated_at')
    .eq('archived', archived)
    .order('pinned', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(200);

  if (workspaceId) query = query.eq('workspace_id', workspaceId);

  const { data, error } = await query;
  if (error) return handleRouteError(error);

  let conversations = data ?? [];
  if (search) {
    conversations = conversations.filter((c) => c.title.toLowerCase().includes(search));
  }
  return NextResponse.json({ conversations });
}

const createSchema = z.object({
  workspace_id: z.string().uuid(),
  title: z.string().trim().min(1).max(200).optional(),
  agent_id: z.string().uuid().nullable().optional()
});

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  try {
    const body = createSchema.parse(await request.json());
    // Verify membership explicitly for a clean 403 instead of an RLS failure.
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', body.workspace_id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!membership) return jsonError('You are not a member of this workspace', 403);

    const { data, error } = await supabase
      .from('conversations')
      .insert({
        workspace_id: body.workspace_id,
        title: body.title ?? 'New conversation',
        agent_id: body.agent_id ?? null,
        created_by: user.id
      })
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ conversation: data }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

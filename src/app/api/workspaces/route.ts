import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

export async function GET() {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const { data: memberships, error } = await supabase
    .from('workspace_members')
    .select('role, workspaces(*)')
    .eq('user_id', user.id);
  if (error) return handleRouteError(error);

  const workspaces = (memberships ?? [])
    .map((m: any) => (m.workspaces ? { ...m.workspaces, role: m.role } : null))
    .filter(Boolean)
    .sort((a: any, b: any) => (a.created_at < b.created_at ? -1 : 1));

  return NextResponse.json({ workspaces });
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(120)
});

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  try {
    const body = createSchema.parse(await request.json());
    const { data: ws, error } = await supabase
      .from('workspaces')
      .insert({ name: body.name, owner_id: user.id })
      .select()
      .single();
    if (error) throw error;

    const { error: memberError } = await supabase
      .from('workspace_members')
      .insert({ workspace_id: ws.id, user_id: user.id, role: 'owner' });
    if (memberError) throw memberError;

    return NextResponse.json({ workspace: ws }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

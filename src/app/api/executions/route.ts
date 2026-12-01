import { NextResponse } from 'next/server';
import { handleRouteError, requireUser } from '@/lib/api';

export async function GET(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const url = new URL(request.url);
  const agentId = url.searchParams.get('agent_id');
  const limit = Math.min(Number(url.searchParams.get('limit') ?? '50') || 50, 100);

  let query = supabase
    .from('agent_executions')
    .select('id, agent_id, task, status, progress, current_step, error, created_at, started_at, completed_at, agents(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (agentId) query = query.eq('agent_id', agentId);

  const { data, error } = await query;
  if (error) return handleRouteError(error);
  return NextResponse.json({ executions: data ?? [] });
}

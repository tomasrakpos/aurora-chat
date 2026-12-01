import { NextResponse } from 'next/server';
import { jsonError, requireUser } from '@/lib/api';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data: execution, error } = await supabase
    .from('agent_executions')
    .select('*, agents(name, avatar)')
    .eq('id', id)
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!execution) return jsonError('Execution not found', 404);

  const { data: events } = await supabase
    .from('execution_events')
    .select('id, seq, type, label, detail, created_at')
    .eq('execution_id', id)
    .order('seq', { ascending: true });

  return NextResponse.json({ execution, events: events ?? [] });
}

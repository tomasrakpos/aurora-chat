import { NextResponse } from 'next/server';
import { jsonError, requireUser } from '@/lib/api';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data: execution } = await supabase
    .from('agent_executions')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();
  if (!execution) return jsonError('Execution not found', 404);

  if (['completed', 'failed', 'cancelled'].includes(execution.status)) {
    return NextResponse.json({ ok: true, status: execution.status });
  }

  const { error } = await supabase
    .from('agent_executions')
    .update({ status: 'cancelled', completed_at: new Date().toISOString(), current_step: 'Cancellation requested' })
    .eq('id', id);
  if (error) return jsonError(error.message, 500);

  const { data: last } = await supabase
    .from('execution_events')
    .select('seq')
    .eq('execution_id', id)
    .order('seq', { ascending: false })
    .limit(1)
    .maybeSingle();

  await supabase.from('execution_events').insert({
    execution_id: id,
    seq: (last?.seq ?? 0) + 1,
    type: 'status',
    label: 'Cancellation requested by user'
  });

  return NextResponse.json({ ok: true, status: 'cancelled' });
}

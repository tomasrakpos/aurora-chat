import { NextResponse } from 'next/server';
import { jsonError, requireUser } from '@/lib/api';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data: agent, error } = await supabase.from('agents').select('*').eq('id', id).maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!agent) return jsonError('Agent not found', 404);

  const { id: _omit, created_at, updated_at, ...rest } = agent;
  const { data: copy, error: insertError } = await supabase
    .from('agents')
    .insert({ ...rest, name: `${agent.name} (copy)` })
    .select()
    .single();
  if (insertError) return jsonError(insertError.message, 500);
  return NextResponse.json({ agent: copy }, { status: 201 });
}

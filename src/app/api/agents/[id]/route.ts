import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
  workspace_id: z.string().uuid().nullable().optional(),
  system_instructions: z.string().max(20_000).optional(),
  provider_id: z.string().uuid().nullable().optional(),
  model: z.string().trim().max(200).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(1).max(200_000).optional(),
  tools: z.array(z.string().max(40)).max(20).optional(),
  knowledge: z.array(z.string().max(200)).max(50).optional(),
  memory_setting: z.enum(['none', 'conversation']).optional(),
  permissions: z.object({ allowWeb: z.boolean(), allowFiles: z.boolean() }).partial().optional(),
  avatar: z.object({ icon: z.string().max(40), tint: z.string().max(40) }).optional(),
  status: z.enum(['active', 'paused', 'archived']).optional()
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data, error } = await supabase
    .from('agents')
    .select('*, providers(name, type, status)')
    .eq('id', id)
    .maybeSingle();
  if (error) return handleRouteError(error);
  if (!data) return jsonError('Agent not found', 404);

  const { data: executions } = await supabase
    .from('agent_executions')
    .select('id, task, status, progress, current_step, created_at, started_at, completed_at')
    .eq('agent_id', id)
    .order('created_at', { ascending: false })
    .limit(20);

  return NextResponse.json({ agent: data, executions: executions ?? [] });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  try {
    const body = patchSchema.parse(await request.json());
    const updates: Record<string, unknown> = { ...body, updated_at: new Date().toISOString() };
    if (body.permissions) {
      const { data: existing } = await supabase.from('agents').select('permissions').eq('id', id).maybeSingle();
      updates.permissions = { ...(existing?.permissions ?? {}), ...body.permissions };
    }
    const { data, error } = await supabase.from('agents').update(updates).eq('id', id).select().single();
    if (error) return handleRouteError(error);
    if (!data) return jsonError('Agent not found', 404);
    return NextResponse.json({ agent: data });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;
  const { error } = await supabase.from('agents').delete().eq('id', id);
  if (error) return handleRouteError(error);
  return NextResponse.json({ ok: true });
}

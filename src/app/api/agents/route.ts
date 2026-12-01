import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, jsonError, requireUser } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';

export async function GET() {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const { data, error } = await supabase
    .from('agents')
    .select('*, providers(name, type, status)')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });
  if (error) return handleRouteError(error);
  return NextResponse.json({ agents: data ?? [] });
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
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
  avatar: z.object({ icon: z.string().max(40), tint: z.string().max(40) }).optional()
});

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const rl = rateLimit(`agents:${user.id}`, 20, 60_000);
  if (!rl.ok) return handleRouteError(new Error('rate'));

  try {
    const body = createSchema.parse(await request.json());
    const { data, error } = await supabase
      .from('agents')
      .insert({
        user_id: user.id,
        name: body.name,
        description: body.description ?? null,
        workspace_id: body.workspace_id ?? null,
        system_instructions: body.system_instructions ?? '',
        provider_id: body.provider_id ?? null,
        model: body.model ?? null,
        temperature: body.temperature ?? 0.7,
        max_tokens: body.max_tokens ?? 2048,
        tools: body.tools ?? [],
        knowledge: body.knowledge ?? [],
        memory_setting: body.memory_setting ?? 'conversation',
        permissions: { allowWeb: false, allowFiles: true, ...(body.permissions ?? {}) },
        avatar: body.avatar ?? { icon: 'sparkles', tint: 'graphite' }
      })
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ agent: data }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

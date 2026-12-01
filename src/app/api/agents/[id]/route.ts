import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { deleteAgent, getAgent, updateAgent } from '@/server/agents/agent.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateAgentSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const agent = await getAgent(ctx, id);
    return NextResponse.json({ agent });
  } catch (err) {
    return handleApiError(err, 'GET /api/agents/[id]');
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const body = updateAgentSchema.parse(await request.json());
    const agent = await updateAgent(ctx, id, body);
    return NextResponse.json({ agent });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/agents/[id]');
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    await deleteAgent(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/agents/[id]');
  }
}

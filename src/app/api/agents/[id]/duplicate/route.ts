import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { duplicateAgent } from '@/server/agents/agent.service';
import { enforceRateLimit } from '@/server/security/rate-limit';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const agent = await duplicateAgent(ctx, id);
    return NextResponse.json({ agent }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/agents/[id]/duplicate');
  }
}

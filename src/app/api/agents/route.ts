import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { createAgent, listAgents } from '@/server/agents/agent.service';
import { BUILT_IN_TOOLS } from '@/server/agents/tools-registry';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { createAgentSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspaceId') || undefined;
    const agents = await listAgents(ctx, workspaceId);
    return NextResponse.json({ agents, availableTools: BUILT_IN_TOOLS });
  } catch (err) {
    return handleApiError(err, 'GET /api/agents');
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const body = createAgentSchema.parse(await request.json());
    const agent = await createAgent(ctx, body);
    return NextResponse.json({ agent }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/agents');
  }
}

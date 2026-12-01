import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { listAgentExecutions } from '@/server/executions/execution.service';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const url = new URL(request.url);
    const agentId = url.searchParams.get('agentId') || undefined;
    const executions = await listAgentExecutions(ctx, agentId);
    return NextResponse.json({ executions });
  } catch (err) {
    return handleApiError(err, 'GET /api/executions');
  }
}

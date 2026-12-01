import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { getAgentExecution } from '@/server/executions/execution.service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const execution = await getAgentExecution(ctx, id);
    return NextResponse.json({ execution });
  } catch (err) {
    return handleApiError(err, 'GET /api/executions/[id]');
  }
}

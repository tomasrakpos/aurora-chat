import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { cancelAgentExecution } from '@/server/executions/execution.service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const execution = await cancelAgentExecution(ctx, id);
    return NextResponse.json({ execution });
  } catch (err) {
    return handleApiError(err, 'POST /api/executions/[id]/cancel');
  }
}

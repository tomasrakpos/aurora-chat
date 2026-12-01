import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { createAndStartAgentExecution } from '@/server/executions/execution.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { executeAgentSchema } from '@/lib/validation/schemas';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'agent_exec');
    const { id } = await context.params;
    const body = executeAgentSchema.parse(await request.json());

    const execution = await createAndStartAgentExecution(ctx, id, {
      task: body.task,
      workspaceId: body.workspaceId,
      conversationId: body.conversationId,
      fileIds: body.fileIds,
      providerIdOverride: body.providerIdOverride,
      modelOverride: body.modelOverride,
      locale: body.locale,
      awaitCompletion: !body.background,
    });

    return NextResponse.json({ execution }, { status: 202 });
  } catch (err) {
    return handleApiError(err, 'POST /api/agents/[id]/execute');
  }
}

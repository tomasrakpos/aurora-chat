import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { deleteWorkspace, updateWorkspace } from '@/server/workspaces/workspace.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateWorkspaceSchema } from '@/lib/validation/schemas';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const body = updateWorkspaceSchema.parse(await request.json());
    const workspace = await updateWorkspace(ctx, id, body);
    return NextResponse.json({ workspace });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/workspaces/[id]');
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
    await deleteWorkspace(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/workspaces/[id]');
  }
}

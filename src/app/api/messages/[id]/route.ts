import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import {
  deleteMessageAndSubsequent,
  editUserMessage,
} from '@/server/messages/message.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateMessageSchema } from '@/lib/validation/schemas';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const body = updateMessageSchema.parse(await request.json());
    const message = await editUserMessage(ctx, id, body.content, body.truncateAfter);
    return NextResponse.json({ message });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/messages/[id]');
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
    await deleteMessageAndSubsequent(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/messages/[id]');
  }
}

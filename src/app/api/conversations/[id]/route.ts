import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import {
  deleteConversation,
  getConversation,
  updateConversation,
} from '@/server/conversations/conversation.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateConversationSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const conversation = await getConversation(ctx, id);
    return NextResponse.json({ conversation });
  } catch (err) {
    return handleApiError(err, 'GET /api/conversations/[id]');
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
    const body = updateConversationSchema.parse(await request.json());
    const conversation = await updateConversation(ctx, id, body);
    return NextResponse.json({ conversation });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/conversations/[id]');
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
    await deleteConversation(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/conversations/[id]');
  }
}

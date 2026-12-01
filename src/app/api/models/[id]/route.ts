import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { deleteModelRecord, updateModelRecord } from '@/server/models/model.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateModelSchema } from '@/lib/validation/schemas';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const body = updateModelSchema.parse(await request.json());
    const model = await updateModelRecord(ctx, id, body);
    return NextResponse.json({ model });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/models/[id]');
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
    await deleteModelRecord(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/models/[id]');
  }
}

import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import {
  deleteProvider,
  getProvider,
  updateProvider,
} from '@/server/providers/provider.service';
import { listModelsForUser } from '@/server/models/model.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateProviderSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const provider = await getProvider(ctx, id);
    return NextResponse.json({ provider });
  } catch (err) {
    return handleApiError(err, 'GET /api/providers/[id]');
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
    const body = updateProviderSchema.parse(await request.json());
    const provider = await updateProvider(ctx, id, body);
    const models = await listModelsForUser(ctx);
    return NextResponse.json({ provider, models });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/providers/[id]');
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
    await deleteProvider(ctx, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'DELETE /api/providers/[id]');
  }
}

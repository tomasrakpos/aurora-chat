import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { testProviderConnection } from '@/server/providers/provider.service';
import { enforceRateLimit } from '@/server/security/rate-limit';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'provider_test');
    const { id } = await context.params;
    const result = await testProviderConnection(ctx, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, 'POST /api/providers/[id]/test');
  }
}

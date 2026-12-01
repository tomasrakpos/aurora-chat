import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { createProvider, listProviders } from '@/server/providers/provider.service';
import { listModelsForUser } from '@/server/models/model.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { createProviderSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const [providers, models] = await Promise.all([
      listProviders(ctx),
      listModelsForUser(ctx),
    ]);
    return NextResponse.json({ providers, models });
  } catch (err) {
    return handleApiError(err, 'GET /api/providers');
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const body = createProviderSchema.parse(await request.json());
    const provider = await createProvider(ctx, body);
    const models = await listModelsForUser(ctx);
    return NextResponse.json({ provider, models }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/providers');
  }
}

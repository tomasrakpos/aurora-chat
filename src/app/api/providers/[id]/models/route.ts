import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import {
  addCustomModel,
  discoverAndSyncProviderModels,
  listModelsForProvider,
} from '@/server/models/model.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { createCustomModelSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const url = new URL(request.url);
    if (url.searchParams.get('discover') === 'true') {
      enforceRateLimit(ctx.userId, 'provider_test');
      const result = await discoverAndSyncProviderModels(ctx, id);
      return NextResponse.json(result);
    }
    const models = await listModelsForProvider(ctx, id);
    return NextResponse.json({ models });
  } catch (err) {
    return handleApiError(err, 'GET /api/providers/[id]/models');
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const { id } = await context.params;
    const body = createCustomModelSchema.parse(await request.json());
    const model = await addCustomModel(ctx, id, body);
    return NextResponse.json({ model }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/providers/[id]/models');
  }
}

import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { ensureUserBootstrapped, updateMe } from '@/server/users/user.service';
import { listProviders } from '@/server/providers/provider.service';
import { listModelsForUser } from '@/server/models/model.service';
import { listAgents } from '@/server/agents/agent.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { updateMeSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const me = await ensureUserBootstrapped(ctx);
    const [providers, models, agents] = await Promise.all([
      listProviders(ctx),
      listModelsForUser(ctx),
      listAgents(ctx),
    ]);

    return NextResponse.json({
      ...me,
      providers,
      models,
      agents,
      backendMode: ctx.mode,
    });
  } catch (err) {
    return handleApiError(err, 'GET /api/me');
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const body = updateMeSchema.parse(await request.json());
    const updated = await updateMe(ctx, body);
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err, 'PATCH /api/me');
  }
}

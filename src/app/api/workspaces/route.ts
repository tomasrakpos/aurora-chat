import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { createWorkspace, listWorkspaces } from '@/server/workspaces/workspace.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { createWorkspaceSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const workspaces = await listWorkspaces(ctx);
    return NextResponse.json({ workspaces });
  } catch (err) {
    return handleApiError(err, 'GET /api/workspaces');
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const body = createWorkspaceSchema.parse(await request.json());
    const workspace = await createWorkspace(ctx, body);
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/workspaces');
  }
}

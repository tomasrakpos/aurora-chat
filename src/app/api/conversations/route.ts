import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import {
  createConversation,
  listConversations,
} from '@/server/conversations/conversation.service';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { createConversationSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspaceId') || undefined;
    const search = url.searchParams.get('search') || undefined;
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const limit = url.searchParams.get('limit')
      ? Number.parseInt(url.searchParams.get('limit')!, 10)
      : 100;
    const offset = url.searchParams.get('offset')
      ? Number.parseInt(url.searchParams.get('offset')!, 10)
      : 0;

    const conversations = await listConversations(ctx, {
      workspaceId,
      search,
      includeArchived,
      limit,
      offset,
    });
    return NextResponse.json({ conversations });
  } catch (err) {
    return handleApiError(err, 'GET /api/conversations');
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'mutation');
    const body = createConversationSchema.parse(await request.json());
    const conversation = await createConversation(ctx, body);
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/conversations');
  }
}

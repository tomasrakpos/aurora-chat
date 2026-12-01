import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { listMessages } from '@/server/messages/message.service';
import { listConversationSuggestions } from '@/server/suggestions/suggestion.service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const url = new URL(request.url);
    const limit = url.searchParams.get('limit')
      ? Number.parseInt(url.searchParams.get('limit')!, 10)
      : 200;
    const before = url.searchParams.get('before') || undefined;

    const [messages, suggestions] = await Promise.all([
      listMessages(ctx, id, { limit, before }),
      listConversationSuggestions(ctx, id),
    ]);

    return NextResponse.json({ messages, suggestions });
  } catch (err) {
    return handleApiError(err, 'GET /api/conversations/[id]/messages');
  }
}

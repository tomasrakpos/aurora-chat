import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { updateSuggestionStatus } from '@/server/suggestions/suggestion.service';

const patchSchema = z.object({
  status: z.enum(['accepted', 'dismissed']),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const body = patchSchema.parse(await request.json());
    await updateSuggestionStatus(ctx, id, body.status);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, 'PATCH /api/suggestions/[id]');
  }
}

import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { getUsageDashboardSummary } from '@/server/usage/usage.service';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const summary = await getUsageDashboardSummary(ctx);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err, 'GET /api/usage');
  }
}

import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/guard';
import { AppError, handleApiError } from '@/server/errors/app-error';
import { listUserFiles, uploadAndProcessFile } from '@/server/files/file.service';
import { enforceRateLimit } from '@/server/security/rate-limit';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspaceId') || undefined;
    const files = await listUserFiles(ctx, workspaceId);
    return NextResponse.json({ files });
  } catch (err) {
    return handleApiError(err, 'GET /api/files');
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth(request);
    enforceRateLimit(ctx.userId, 'upload');

    const formData = await request.formData();
    const rawFile = formData.get('file');
    if (!rawFile || !(rawFile instanceof File)) {
      throw new AppError('VALIDATION_ERROR', 'No file field provided in multipart upload.', 400);
    }

    const workspaceId = (formData.get('workspaceId') as string | null) || null;
    const conversationId = (formData.get('conversationId') as string | null) || null;

    const arrayBuffer = await rawFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const file = await uploadAndProcessFile(ctx, {
      fileName: rawFile.name,
      mimeType: rawFile.type || 'application/octet-stream',
      buffer,
      workspaceId,
      conversationId,
    });

    return NextResponse.json({ file }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'POST /api/files');
  }
}

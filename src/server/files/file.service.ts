import crypto from 'node:crypto';
import path from 'node:path';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { FileRecord } from '@/types/domain';
import type { NormalizedContentImage } from '@/server/ai/types';

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.txt',
  '.md',
  '.markdown',
  '.docx',
  '.csv',
  '.json',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
]);

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^\w.\- ()\u0600-\u06FF]/g, '_');
  return base.slice(0, 120) || 'document.txt';
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

async function parseUploadedBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
): Promise<{ extractedText: string | null; metadata: FileRecord['metadata'] }> {
  const ext = path.extname(fileName).toLowerCase();
  const lowerMime = mimeType.toLowerCase();

  // 1. Images -> base64 data URL stored for multimodal vision adapters
  if (lowerMime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
    const resolvedMime = lowerMime.startsWith('image/')
      ? lowerMime
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';

    const previewDataUrl =
      buffer.byteLength <= 4 * 1024 * 1024
        ? `data:${resolvedMime};base64,${buffer.toString('base64')}`
        : undefined;

    return {
      extractedText: null,
      metadata: {
        format: 'image',
        previewDataUrl,
      },
    };
  }

  // 2. PDF -> unpdf serverless extractor
  if (ext === '.pdf' || lowerMime === 'application/pdf') {
    const { extractText } = await import('unpdf');
    const uint8 = new Uint8Array(buffer);
    const parsed = await extractText(uint8, { mergePages: true });
    const text = Array.isArray(parsed.text) ? parsed.text.join('\n\n') : String(parsed.text ?? '');
    const clipped = text.trim().slice(0, 120_000);
    return {
      extractedText: clipped,
      metadata: {
        format: 'pdf',
        pageCount: parsed.totalPages,
        wordCount: countWords(clipped),
        charCount: clipped.length,
      },
    };
  }

  // 3. DOCX -> mammoth XML raw text extractor
  if (
    ext === '.docx' ||
    lowerMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    const clipped = (result.value ?? '').trim().slice(0, 120_000);
    return {
      extractedText: clipped,
      metadata: {
        format: 'docx',
        wordCount: countWords(clipped),
        charCount: clipped.length,
      },
    };
  }

  // 4. CSV -> tabular summary + content
  if (ext === '.csv' || lowerMime === 'text/csv') {
    const raw = buffer.toString('utf8').slice(0, 120_000);
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const header = lines[0] ?? '';
    const summary = `CSV Dataset (${lines.length} non-empty rows, columns: ${header})\n\n${raw}`;
    return {
      extractedText: summary,
      metadata: {
        format: 'csv',
        wordCount: countWords(raw),
        charCount: raw.length,
      },
    };
  }

  // 5. JSON -> validated & formatted
  if (ext === '.json' || lowerMime === 'application/json') {
    const raw = buffer.toString('utf8').slice(0, 120_000);
    try {
      const parsed = JSON.parse(raw) as unknown;
      const pretty = JSON.stringify(parsed, null, 2).slice(0, 120_000);
      return {
        extractedText: pretty,
        metadata: {
          format: 'json',
          charCount: pretty.length,
        },
      };
    } catch {
      throw new AppError('VALIDATION_ERROR', 'Uploaded JSON file contains invalid syntax.', 400);
    }
  }

  // 6. Plain Text / Markdown
  const text = buffer.toString('utf8').slice(0, 120_000);
  return {
    extractedText: text,
    metadata: {
      format: ext === '.md' || ext === '.markdown' ? 'markdown' : 'text',
      wordCount: countWords(text),
      charCount: text.length,
    },
  };
}

export async function uploadAndProcessFile(
  ctx: AuthenticatedContext,
  input: {
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    workspaceId?: string | null;
    conversationId?: string | null;
  },
): Promise<FileRecord> {
  if (input.buffer.byteLength === 0) {
    throw new AppError('VALIDATION_ERROR', 'Uploaded file is empty.', 400);
  }
  if (input.buffer.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      'PAYLOAD_TOO_LARGE',
      'File exceeds maximum allowed upload size of 15 MB.',
      413,
    );
  }

  const safeName = sanitizeFileName(input.fileName);
  const ext = path.extname(safeName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      'VALIDATION_ERROR',
      `Unsupported file format "${ext || 'unknown'}". Supported: PDF, DOCX, TXT, MD, CSV, JSON, PNG, JPG, WEBP, GIF.`,
      400,
    );
  }

  const { extractedText, metadata } = await parseUploadedBuffer(
    input.buffer,
    safeName,
    input.mimeType || 'application/octet-stream',
  );

  const fileId = crypto.randomUUID();
  const storagePath = `${ctx.userId}/${fileId}-${safeName}`;
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const storageClient = ctx.admin ?? ctx.supabase;
    const { error: uploadErr } = await storageClient.storage
      .from('workspace-files')
      .upload(storagePath, input.buffer, {
        contentType: input.mimeType || 'application/octet-stream',
        upsert: false,
      });

    if (uploadErr) {
      throw new AppError('INTERNAL_ERROR', `Storage upload failed: ${uploadErr.message}`, 500);
    }

    const { data, error } = await ctx.supabase
      .from('files')
      .insert({
        id: fileId,
        user_id: ctx.userId,
        workspace_id: input.workspaceId ?? null,
        conversation_id: input.conversationId ?? null,
        name: safeName,
        mime_type: input.mimeType || 'application/octet-stream',
        size_bytes: input.buffer.byteLength,
        storage_path: storagePath,
        extracted_text: extractedText,
        metadata,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError('INTERNAL_ERROR', error?.message ?? 'Failed to save file metadata.', 500);
    }

    return {
      id: String(data.id),
      user_id: String(data.user_id),
      workspace_id: data.workspace_id ? String(data.workspace_id) : null,
      conversation_id: data.conversation_id ? String(data.conversation_id) : null,
      name: String(data.name),
      mime_type: String(data.mime_type),
      size_bytes: Number(data.size_bytes),
      storage_path: String(data.storage_path),
      extracted_text: data.extracted_text ? String(data.extracted_text) : null,
      metadata: (data.metadata as FileRecord['metadata']) ?? {},
      created_at: String(data.created_at),
    };
  }

  const db = readLocalDb();
  const record: FileRecord = {
    id: fileId,
    user_id: ctx.userId,
    workspace_id: input.workspaceId ?? null,
    conversation_id: input.conversationId ?? null,
    name: safeName,
    mime_type: input.mimeType || 'application/octet-stream',
    size_bytes: input.buffer.byteLength,
    storage_path: storagePath,
    extracted_text: extractedText,
    metadata,
    created_at: now,
  };
  db.files.push(record);
  writeLocalDb(db);
  return record;
}

export async function getFilesByIds(
  ctx: AuthenticatedContext,
  fileIds: string[],
): Promise<FileRecord[]> {
  if (fileIds.length === 0) return [];

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const { data } = await ctx.supabase
      .from('files')
      .select('*')
      .eq('user_id', ctx.userId)
      .in('id', fileIds);

    return (data ?? []).map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      workspace_id: row.workspace_id ? String(row.workspace_id) : null,
      conversation_id: row.conversation_id ? String(row.conversation_id) : null,
      name: String(row.name),
      mime_type: String(row.mime_type),
      size_bytes: Number(row.size_bytes),
      storage_path: String(row.storage_path),
      extracted_text: row.extracted_text ? String(row.extracted_text) : null,
      metadata: (row.metadata as FileRecord['metadata']) ?? {},
      created_at: String(row.created_at),
    }));
  }

  const idSet = new Set(fileIds);
  const db = readLocalDb();
  return db.files.filter((f) => f.user_id === ctx.userId && idSet.has(f.id));
}

export async function listUserFiles(
  ctx: AuthenticatedContext,
  workspaceId?: string,
): Promise<FileRecord[]> {
  if (ctx.mode === 'supabase' && ctx.supabase) {
    let q = ctx.supabase
      .from('files')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (workspaceId) q = q.eq('workspace_id', workspaceId);
    const { data } = await q;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      workspace_id: row.workspace_id ? String(row.workspace_id) : null,
      conversation_id: row.conversation_id ? String(row.conversation_id) : null,
      name: String(row.name),
      mime_type: String(row.mime_type),
      size_bytes: Number(row.size_bytes),
      storage_path: String(row.storage_path),
      extracted_text: row.extracted_text ? String(row.extracted_text) : null,
      metadata: (row.metadata as FileRecord['metadata']) ?? {},
      created_at: String(row.created_at),
    }));
  }

  const db = readLocalDb();
  return db.files.filter(
    (f) => f.user_id === ctx.userId && (!workspaceId || f.workspace_id === workspaceId),
  );
}

export async function deleteUserFile(ctx: AuthenticatedContext, fileId: string): Promise<void> {
  const files = await getFilesByIds(ctx, [fileId]);
  const target = files[0];
  if (!target) throw new AppError('NOT_FOUND', 'File not found.', 404);

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const storageClient = ctx.admin ?? ctx.supabase;
    await storageClient.storage.from('workspace-files').remove([target.storage_path]);
    await ctx.supabase.from('files').delete().eq('id', fileId).eq('user_id', ctx.userId);
    return;
  }

  const db = readLocalDb();
  db.files = db.files.filter((f) => !(f.id === fileId && f.user_id === ctx.userId));
  writeLocalDb(db);
}

export function prepareFilesForAiPrompt(files: FileRecord[]): {
  documentContextBlock: string;
  images: NormalizedContentImage[];
} {
  const docBlocks: string[] = [];
  const images: NormalizedContentImage[] = [];

  for (const file of files) {
    if (file.metadata?.previewDataUrl?.startsWith('data:')) {
      const match = file.metadata.previewDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match && match[1] && match[2]) {
        images.push({ mimeType: match[1], base64Data: match[2] });
      }
    }
    if (file.extracted_text) {
      docBlocks.push(
        `--- ATTACHED DOCUMENT: "${file.name}" (${file.mime_type}, ${file.size_bytes} bytes) ---\n${file.extracted_text.slice(0, 40_000)}\n--- END DOCUMENT "${file.name}" ---`,
      );
    }
  }

  return {
    documentContextBlock: docBlocks.join('\n\n'),
    images,
  };
}

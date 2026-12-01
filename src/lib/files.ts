/**
 * File validation + text extraction for chat context injection.
 * Supported for extraction: txt, md, csv, json, log, pdf, docx.
 * Images are stored and referenced; vision only works if the chosen model
 * supports it — we say so rather than pretend otherwise.
 */
import mammoth from 'mammoth';

export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_MIME: Record<string, { ext: string[]; extract: boolean }> = {
  'text/plain': { ext: ['txt', 'log'], extract: true },
  'text/markdown': { ext: ['md'], extract: true },
  'text/csv': { ext: ['csv'], extract: true },
  'application/json': { ext: ['json'], extract: true },
  'application/pdf': { ext: ['pdf'], extract: true },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: ['docx'], extract: true },
  'image/png': { ext: ['png'], extract: false },
  'image/jpeg': { ext: ['jpg', 'jpeg'], extract: false },
  'image/webp': { ext: ['webp'], extract: false },
  'image/gif': { ext: ['gif'], extract: false }
};

export const ACCEPT_LIST = Object.keys(ALLOWED_MIME).join(',');

export function validateUpload(name: string, mimeType: string, sizeBytes: number): { ok: true } | { ok: false; error: string } {
  if (sizeBytes <= 0) return { ok: false, error: 'File is empty' };
  if (sizeBytes > MAX_FILE_BYTES) return { ok: false, error: 'File exceeds the 25 MB limit' };
  if (!ALLOWED_MIME[mimeType]) {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    const known = Object.values(ALLOWED_MIME).some((v) => v.ext.includes(ext));
    if (!known) return { ok: false, error: `Unsupported file type: ${mimeType || ext || 'unknown'}` };
  }
  return { ok: true };
}

const MAX_EXTRACTED = 60_000;

export async function extractText(buffer: Buffer, mimeType: string, name: string): Promise<string | null> {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  try {
    if (mimeType === 'application/pdf' || ext === 'pdf') {
      // Import the inner module to avoid pdf-parse's debug entry point.
      const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default as (b: Buffer) => Promise<{ text: string }>;
      const result = await pdfParse(buffer);
      return result.text?.trim().slice(0, MAX_EXTRACTED) || null;
    }
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx') {
      const result = await mammoth.extractRawText({ buffer });
      return result.value?.trim().slice(0, MAX_EXTRACTED) || null;
    }
    const textLike =
      mimeType.startsWith('text/') ||
      mimeType === 'application/json' ||
      ['json', 'csv', 'md', 'txt', 'log'].includes(ext);
    if (textLike) {
      return buffer.toString('utf8').slice(0, MAX_EXTRACTED);
    }
    return null;
  } catch (err) {
    // Extraction failure is not fatal — the file is still stored and referenced.
    console.error('extractText failed', { name, mimeType, error: (err as Error).message });
    return null;
  }
}

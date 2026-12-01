import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { logger, redactString } from '@/server/logging/logger';

export type AppErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'SSRF_BLOCKED'
  | 'PAYLOAD_TOO_LARGE'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_DISABLED'
  | 'PROVIDER_AUTH_ERROR'
  | 'PROVIDER_RATE_LIMIT'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(code: AppErrorCode, message: string, status = 400, details?: unknown) {
    super(redactString(message));
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function sanitizeErrorMessage(err: unknown): string {
  if (err instanceof AppError) return redactString(err.message);
  if (err instanceof ZodError) {
    return err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
  }
  if (err instanceof Error) {
    return redactString(err.message).slice(0, 400);
  }
  return 'An unexpected server error occurred.';
}

export function handleApiError(err: unknown, context?: string): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: redactString(err.message),
        },
      },
      { status: err.status },
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR' as AppErrorCode,
          message: sanitizeErrorMessage(err),
          issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      },
      { status: 400 },
    );
  }

  logger.error('unhandled_api_error', {
    context,
    message: err instanceof Error ? err.message : String(err),
  });

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR' as AppErrorCode,
        message: 'Internal server error. Please try again.',
      },
    },
    { status: 500 },
  );
}

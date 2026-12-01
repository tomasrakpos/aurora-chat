import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { createClient } from '@/lib/supabase/server';

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...(extra ?? {}) }, { status });
}

/** Authenticate + return a cookie-bound (RLS) supabase client. */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { supabase, user: null, errorResponse: jsonError('Unauthorized', 401) };
  }
  return { supabase, user, errorResponse: null as null };
}

export function handleRouteError(err: unknown) {
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return jsonError(`${first?.path.join('.') ?? 'input'}: ${first?.message ?? 'Invalid input'}`, 422);
  }
  console.error('route error:', err);
  return jsonError('Internal server error', 500);
}

export function sseHeaders() {
  return {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  };
}

export function sseEncode(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

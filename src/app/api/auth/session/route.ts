import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AppError, handleApiError } from '@/server/errors/app-error';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import {
  IDENTITY_NAME_MAX_LENGTH,
  identityEmail,
  normalizeIdentityName,
  resolveAuthEmail,
  validateIdentityName,
} from '@/server/auth/identity';
import {
  applySessionCookies,
  clearSessionCookies,
  SESSION_ACCESS_COOKIE,
  SESSION_REFRESH_COOKIE,
} from '@/server/auth/session-cookies';
import { enforceRateLimit } from '@/server/security/rate-limit';
import { logger } from '@/server/logging/logger';
import { cookies } from 'next/headers';

const sessionSchema = z.object({
  action: z.enum(['signin', 'signup']),
  name: z.string().trim().min(1, 'Name is required.').max(IDENTITY_NAME_MAX_LENGTH + 40),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  locale: z.enum(['en', 'fa']).optional(),
});

const SESSION_TIMEOUT_MS = 12_000;

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Bounds every Supabase round-trip so a slow upstream fails loudly instead of hanging. */
async function bounded<T>(work: PromiseLike<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new AppError('INTERNAL_ERROR', `Authentication timed out while ${label}. Please retry.`, 504)),
      SESSION_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Name + password authentication, executed entirely server-side.
 *
 * The browser posts { action, name, password } to this endpoint and receives an httpOnly
 * session cookie. Supabase is never contacted from the browser, so the workspace still
 * signs in on networks where *.supabase.co is filtered or slow.
 */
export async function POST(request: Request) {
  try {
    enforceRateLimit(`auth:${clientIp(request)}`, 'auth');

    const body = sessionSchema.parse(await request.json());
    const resolved = resolveAuthEmail(body.name);
    if (!resolved.ok) {
      throw new AppError('VALIDATION_ERROR', resolved.message, 400);
    }

    if (resolved.isEmail && body.action === 'signup') {
      throw new AppError(
        'VALIDATION_ERROR',
        'Choose a name to create an account — email addresses only work for existing accounts.',
        400,
      );
    }

    const supabase = anonClient();
    if (!supabase) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Authentication is not configured on this deployment.',
        500,
      );
    }

    if (body.action === 'signup') {
      const validated = validateIdentityName(body.name);
      if (!validated.ok) {
        throw new AppError('VALIDATION_ERROR', validated.message, 400);
      }

      const admin = getSupabaseAdminClient();
      if (!admin) {
        throw new AppError('INTERNAL_ERROR', 'Account provisioning is not configured on this deployment.', 500);
      }

      const { data: existing, error: lookupError } = await bounded(
        admin.from('profiles').select('id').eq('username', validated.name).limit(1),
        'checking the name',
      );
      if (lookupError) {
        logger.error('auth.signup.username_lookup_failed', { message: lookupError.message });
        throw new AppError('INTERNAL_ERROR', 'Could not verify the name. Please try again.', 500);
      }
      if (existing && existing.length > 0) {
        throw new AppError('CONFLICT', 'This name is already taken. Try signing in instead.', 409);
      }

      const { data: created, error: createError } = await bounded(
        admin.auth.admin.createUser({
          email: identityEmail(validated.name),
          password: body.password,
          email_confirm: true,
          user_metadata: {
            username: validated.name,
            full_name: validated.name,
            locale: body.locale ?? 'en',
          },
        }),
        'creating the account',
      );

      if (createError || !created?.user) {
        const raw = `${createError?.message ?? ''} ${createError?.code ?? ''}`.toLowerCase();
        if (
          raw.includes('already') ||
          raw.includes('exists') ||
          raw.includes('duplicate') ||
          raw.includes('profiles_username_key')
        ) {
          throw new AppError('CONFLICT', 'This name is already taken. Try signing in instead.', 409);
        }
        logger.error('auth.signup.create_user_failed', { message: createError?.message ?? 'unknown' });
        throw new AppError('INTERNAL_ERROR', 'Could not create the account. Please try again.', 500);
      }

      logger.info('auth.signup.created', { userId: created.user.id });
    }

    const { data: signIn, error: signInError } = await bounded(
      supabase.auth.signInWithPassword({ email: resolved.email, password: body.password }),
      'starting the session',
    );

    if (signInError || !signIn?.session) {
      if (body.action === 'signup') {
        throw new AppError(
          'INTERNAL_ERROR',
          'The account was created but the session could not be started. Please sign in.',
          500,
        );
      }
      throw new AppError('UNAUTHORIZED', 'Name or password is incorrect.', 401);
    }

    const displayName =
      normalizeIdentityName(
        (signIn.user.user_metadata?.username as string | undefined) ||
          (signIn.user.user_metadata?.full_name as string | undefined) ||
          resolved.name ||
          'User',
      ) || 'User';

    logger.info('auth.session.issued', { userId: signIn.user.id, action: body.action });

    const response = NextResponse.json(
      { user: { id: signIn.user.id, name: displayName }, action: body.action },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    return applySessionCookies(response, {
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
    });
  } catch (err) {
    return handleApiError(err, 'api/auth/session');
  }
}

/** Sign out: clears the httpOnly session cookies (and any stale local sandbox token). */
export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_ACCESS_COOKIE);
  cookieStore.delete(SESSION_REFRESH_COOKIE);
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  return clearSessionCookies(response);
}

/** Secret-free diagnostics for operators. */
export async function GET() {
  return NextResponse.json(
    {
      nameAndPasswordOnly: true,
      supabaseAuthConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      ),
      provisioningConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
      ),
      sessionTransport: 'httpOnly-cookie',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

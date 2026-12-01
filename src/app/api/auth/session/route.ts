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
import { enforceRateLimit } from '@/server/security/rate-limit';
import { logger } from '@/server/logging/logger';

const sessionSchema = z.object({
  action: z.enum(['signin', 'signup']),
  name: z.string().trim().min(1, 'Name is required.').max(IDENTITY_NAME_MAX_LENGTH + 40),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  locale: z.enum(['en', 'fa']).optional(),
});

export interface SessionPayload {
  access_token: string;
  refresh_token: string;
  expires_at: number | null;
  expires_in: number;
  token_type: string;
  user: { id: string; name: string };
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  return ip;
}

function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Diagnostics (no secrets, no identifiers): lets operators confirm the deployment can
 * authenticate and provision accounts before a user ever submits the form.
 */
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
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

/**
 * Name + password sessions.
 *
 * The UI collects only a name and a password. This route maps the name to its
 * deterministic internal address, authenticates against Supabase Auth, and returns
 * the session tokens for the browser client to adopt via `setSession`.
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
        'Choose a name (letters and digits) to create an account — email addresses are only used to sign in to existing accounts.',
        400,
      );
    }

    const supabase = anonClient();
    if (!supabase) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Authentication is not configured on this deployment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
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

      // Friendly duplicate check before touching Auth.
      // Exact match keeps PostgREST wildcards out of the comparison; case variants
      // are additionally caught by the deterministic address collision below.
      const { data: existing, error: lookupError } = await admin
        .from('profiles')
        .select('id')
        .eq('username', validated.name)
        .limit(1);
      if (lookupError) {
        logger.error('auth.signup.username_lookup_failed', { message: lookupError.message });
        throw new AppError('INTERNAL_ERROR', 'Could not verify the name. Please try again.', 500);
      }
      if (existing && existing.length > 0) {
        throw new AppError('CONFLICT', 'This name is already taken. Try signing in instead.', 409);
      }

      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: identityEmail(validated.name),
        password: body.password,
        email_confirm: true,
        user_metadata: {
          username: validated.name,
          full_name: validated.name,
          locale: body.locale ?? 'en',
        },
      });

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

    // Authenticate the resolved identity (also right after signup) to mint a session.
    const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({
      email: resolved.email,
      password: body.password,
    });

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

    const profileName =
      normalizeIdentityName(
        (signIn.user.user_metadata?.username as string | undefined) ||
          (signIn.user.user_metadata?.full_name as string | undefined) ||
          resolved.name ||
          'User',
      ) || 'User';

    const payload: SessionPayload = {
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
      expires_at: signIn.session.expires_at ?? null,
      expires_in: signIn.session.expires_in ?? 3600,
      token_type: signIn.session.token_type ?? 'bearer',
      user: { id: signIn.user.id, name: profileName },
    };

    logger.info('auth.session.issued', { userId: signIn.user.id, action: body.action });

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    return handleApiError(err, 'api/auth/session');
  }
}

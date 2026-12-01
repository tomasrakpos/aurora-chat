import { cookies } from 'next/headers';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '@/server/errors/app-error';
import { createSupabaseUserServerClient, getSupabaseAdminClient } from '@/lib/supabase/server';
import { isSupabaseReachableFromServer, readLocalDb } from '@/server/storage/local-fallback';

export interface AuthenticatedContext {
  userId: string;
  email: string;
  mode: 'supabase' | 'local';
  supabase: SupabaseClient | null;
  admin: SupabaseClient | null;
}

export const LOCAL_SESSION_COOKIE = 'aurora_local_session';

/**
 * Verifies user authentication via Supabase JWT (Authorization Bearer or SSR cookie)
 * in production, with local encrypted session support in offline/firewalled dev & tests.
 */
export async function requireAuth(request?: Request): Promise<AuthenticatedContext> {
  const authHeader = request?.headers.get('authorization') ?? '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : undefined;

  const supabaseOnline = await isSupabaseReachableFromServer();

  if (supabaseOnline) {
    const supabase = await createSupabaseUserServerClient(bearerToken);
    if (!supabase) {
      throw new AppError('INTERNAL_ERROR', 'Supabase client is not configured.', 500);
    }
    const { data, error } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (error || !data?.user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required. Please sign in.', 401);
    }

    return {
      userId: data.user.id,
      email: data.user.email ?? '',
      mode: 'supabase',
      supabase,
      admin: getSupabaseAdminClient() ?? supabase,
    };
  }

  // Offline/firewalled sandbox (Arena preview, local `next start`) or test environment.
  // Deployed Vercel builds are strict: no local session fallback is ever accepted there.
  if (process.env.VERCEL) {
    throw new AppError('INTERNAL_ERROR', 'Database authentication service unavailable.', 503);
  }

  let sessionToken = bearerToken;
  if (!sessionToken) {
    try {
      const cookieStore = await cookies();
      sessionToken = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
    } catch {
      // No request cookie context
    }
  }

  // Also check if bearerToken is a valid Supabase JWT decoded locally in firewalled dev preview
  // when the browser authenticated directly against Supabase Auth!
  if (sessionToken && sessionToken.split('.').length === 3) {
    try {
      const payloadJson = Buffer.from(sessionToken.split('.')[1] ?? '', 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson) as { sub?: string; email?: string; exp?: number; iss?: string };
      const expectedHost = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
      if (
        payload.sub &&
        payload.exp &&
        payload.exp * 1000 > Date.now() &&
        expectedHost &&
        payload.iss?.startsWith(expectedHost)
      ) {
        return {
          userId: payload.sub,
          email: payload.email ?? '',
          mode: 'local',
          supabase: null,
          admin: null,
        };
      }
    } catch {
      // Not a JWT; check local session map below
    }
  }

  if (sessionToken) {
    const db = readLocalDb();
    const session = db.sessions[sessionToken];
    if (session && session.expires_at > Date.now()) {
      return {
        userId: session.user_id,
        email: session.email,
        mode: 'local',
        supabase: null,
        admin: null,
      };
    }
  }

  throw new AppError('UNAUTHORIZED', 'Authentication required. Please sign in.', 401);
}

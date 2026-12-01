import { cookies } from 'next/headers';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { AppError } from '@/server/errors/app-error';
import { createSupabaseUserServerClient, getSupabaseAdminClient } from '@/lib/supabase/server';
import { isSupabaseReachableFromServer, readLocalDb } from '@/server/storage/local-fallback';
import {
  SESSION_ACCESS_COOKIE,
  SESSION_COOKIE_OPTIONS,
  SESSION_REFRESH_COOKIE,
} from '@/server/auth/session-cookies';

const AUTH_CALL_TIMEOUT_MS = 10_000;

function withDeadline<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new AppError('INTERNAL_ERROR', 'Authentication timed out. Please retry.', 504)),
      AUTH_CALL_TIMEOUT_MS,
    );
  });
  return Promise.race([work, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}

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
    const cookieStore = await cookies().catch(() => null);

    // Prefer the request's own Cookie header when a Request is available (works for
    // streaming routes and for callers that build a synthetic request), then fall back
    // to the framework cookie store.
    const rawCookieHeader = request?.headers.get('cookie') ?? '';
    const parseCookie = (name: string): string | undefined => {
      if (!rawCookieHeader) return undefined;
      for (const part of rawCookieHeader.split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return decodeURIComponent(rest.join('='));
      }
      return undefined;
    };

    const accessCookie = parseCookie(SESSION_ACCESS_COOKIE) ?? cookieStore?.get(SESSION_ACCESS_COOKIE)?.value;
    const refreshCookie =
      parseCookie(SESSION_REFRESH_COOKIE) ?? cookieStore?.get(SESSION_REFRESH_COOKIE)?.value;

    // Bearer tokens (API clients, local sandbox) take precedence over the cookie session.
    const accessToken = bearerToken ?? accessCookie;
    if (!accessToken) {
      throw new AppError('UNAUTHORIZED', 'Authentication required. Please sign in.', 401);
    }

    const resolveUser = async (token: string): Promise<User | null> => {
      const client = await createSupabaseUserServerClient(token);
      if (!client) throw new AppError('INTERNAL_ERROR', 'Supabase client is not configured.', 500);
      const { data } = await withDeadline(client.auth.getUser(token));
      return data?.user ?? null;
    };

    let user: User | null = null;
    try {
      user = await resolveUser(accessToken);
    } catch (err) {
      if (err instanceof AppError && err.code === 'INTERNAL_ERROR') throw err;
    }

    // Access token expired: rotate it with the refresh cookie, server-side, once.
    if (!user && refreshCookie && !bearerToken) {
      const refreshed = await refreshSession(refreshCookie);
      if (refreshed) {
        user = refreshed.user;
        if (cookieStore) {
          try {
            cookieStore.set(SESSION_ACCESS_COOKIE, refreshed.access_token, {
              ...SESSION_COOKIE_OPTIONS,
              maxAge: 60 * 60,
            });
            cookieStore.set(SESSION_REFRESH_COOKIE, refreshed.refresh_token, {
              ...SESSION_COOKIE_OPTIONS,
              maxAge: 60 * 60 * 24 * 30,
            });
          } catch {
            // Read-only cookie context (e.g. streaming route); the session still works.
          }
        }
      }
    }

    if (!user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required. Please sign in.', 401);
    }

    const supabase = await createSupabaseUserServerClient(accessToken);
    return {
      userId: user.id,
      email: user.email ?? '',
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


/** Exchanges a refresh token for a fresh session using the anon key (server-side only). */
async function refreshSession(
  refreshToken: string,
): Promise<{ user: User; access_token: string; refresh_token: string } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await withDeadline(
      client.auth.refreshSession({ refresh_token: refreshToken }),
    );
    if (error || !data.session?.access_token || !data.user) return null;
    return {
      user: data.user,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    };
  } catch {
    return null;
  }
}

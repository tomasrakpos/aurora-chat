import type { NextResponse } from 'next/server';

/**
 * Sessions live in httpOnly cookies so the browser never has to reach Supabase and
 * tokens are never exposed to JavaScript (no XSS token theft, no localStorage copy).
 */
export const SESSION_ACCESS_COOKIE = 'aurora_session_at';
export const SESSION_REFRESH_COOKIE = 'aurora_session_rt';

const ACCESS_MAX_AGE = 60 * 60; // 1 hour, mirrors the Supabase access token
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface IssuedSession {
  access_token: string;
  refresh_token: string;
}

/** Secure cookies on deployed HTTPS (Vercel); plain HTTP previews still work locally. */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true as const,
  sameSite: 'lax' as const,
  secure: Boolean(process.env.VERCEL),
  path: '/',
};

const baseCookie = SESSION_COOKIE_OPTIONS;

export function applySessionCookies(response: NextResponse, session: IssuedSession): NextResponse {
  response.cookies.set(SESSION_ACCESS_COOKIE, session.access_token, {
    ...baseCookie,
    maxAge: ACCESS_MAX_AGE,
  });
  response.cookies.set(SESSION_REFRESH_COOKIE, session.refresh_token, {
    ...baseCookie,
    maxAge: REFRESH_MAX_AGE,
  });
  return response;
}

export function clearSessionCookies(response: NextResponse): NextResponse {
  for (const name of [SESSION_ACCESS_COOKIE, SESSION_REFRESH_COOKIE]) {
    response.cookies.set(name, '', { ...baseCookie, maxAge: 0 });
  }
  return response;
}

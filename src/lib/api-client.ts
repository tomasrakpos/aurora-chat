'use client';

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

let localTokenMemory: string | null = null;

export function setLocalAuthToken(token: string | null): void {
  localTokenMemory = token;
  if (typeof window !== 'undefined') {
    if (token) {
      window.sessionStorage.setItem('aurora_local_token', token);
    } else {
      window.sessionStorage.removeItem('aurora_local_token');
    }
  }
}

export function getLocalAuthToken(): string | null {
  if (localTokenMemory) return localTokenMemory;
  if (typeof window !== 'undefined') {
    return window.sessionStorage.getItem('aurora_local_token');
  }
  return null;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const sb = getSupabaseBrowserClient();
  if (sb) {
    try {
      const { data } = await sb.auth.getSession();
      if (data.session?.access_token) {
        return { Authorization: `Bearer ${data.session.access_token}` };
      }
    } catch {
      // Fallback to local token if Supabase browser session is unavailable
    }
  }
  const localToken = getLocalAuthToken();
  if (localToken) {
    return { Authorization: `Bearer ${localToken}` };
  }
  return {};
}

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(message: string, code = 'API_ERROR', status = 400) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
  }
}

export const API_TIMEOUT_MS = 25_000;

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  const headers: Record<string, string> = {
    ...authHeaders,
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((init.headers as Record<string, string>) ?? {}),
  };

  // Hard ceiling so a stalled upstream can never leave the UI spinning for minutes.
  const controller = new AbortController();
  const hasCallerSignal = Boolean(init.signal);
  const timer = hasCallerSignal ? null : setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      signal: init.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(
        'The request timed out. Please check your connection and try again.',
        'TIMEOUT',
        408,
      );
    }
    throw new ApiClientError(
      'Could not reach Aurora. Check your connection and try again.',
      'NETWORK_ERROR',
      0,
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = 'API_ERROR';
    try {
      const json = (await res.json()) as { error?: { code?: string; message?: string } };
      if (json.error?.message) message = json.error.message;
      if (json.error?.code) code = json.error.code;
    } catch {
      // ignore non-json error body
    }
    throw new ApiClientError(message, code, res.status);
  }

  return (await res.json()) as T;
}

import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

/**
 * TEMPORARY diagnostic endpoint (no secrets, no row data returned).
 * Times every transport the app relies on so a hanging dependency can be identified
 * from production. Removed once the auth incident is closed.
 */
const PROBE_TIMEOUT_MS = 8000;

type Probe = { name: string; ok: boolean; ms: number; detail?: unknown; error?: string };

async function timed(name: string, fn: () => Promise<unknown>): Promise<Probe> {
  const started = Date.now();
  try {
    const detail = await fn();
    return { name, ok: true, ms: Date.now() - started, detail };
  } catch (err) {
    return {
      name,
      ok: false,
      ms: Date.now() - started,
      error: (err instanceof Error ? `${err.name}: ${err.message}` : String(err)).slice(0, 200),
    };
  }
}

async function rawFetch(url: string, headers: Record<string, string>): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: controller.signal, cache: 'no-store' });
    return res.status;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

  const probes: Probe[] = [];

  probes.push(
    await timed('raw.auth.health', () =>
      rawFetch(`${url}/auth/v1/health`, { apikey: anonKey }),
    ),
  );

  probes.push(
    await timed('raw.rest.count', () =>
      rawFetch(`${url}/rest/v1/profiles?select=id&limit=1`, {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      }),
    ),
  );

  probes.push(
    await timed('sdk.rest.select', async () => {
      const admin = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await admin.from('profiles').select('id').limit(1);
      if (error) throw new Error(error.message);
      return 'ok';
    }),
  );

  probes.push(
    await timed('sdk.auth.getUser', async () => {
      const client = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { error } = await client.auth.getUser('not-a-real-token');
      return error ? `rejected:${error.status ?? 'n/a'}` : 'unexpected-ok';
    }),
  );

  probes.push(
    await timed('sdk.auth.signIn.bad-creds', async () => {
      const client = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { error } = await client.auth.signInWithPassword({
        email: 'probe-nonexistent@id.aurora-workspace.app',
        password: 'not-a-real-password',
      });
      return error ? `rejected:${error.status ?? 'n/a'}` : 'unexpected-ok';
    }),
  );

  return NextResponse.json(
    {
      node: process.version,
      runtime: process.env.VERCEL ? 'vercel' : 'self-hosted',
      totalMs: probes.reduce((sum, p) => sum + p.ms, 0),
      probes,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

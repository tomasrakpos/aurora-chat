import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { identityEmail, normalizeIdentityName } from '@/server/auth/identity';
import { requireAuth } from '@/server/auth/guard';
import { SESSION_ACCESS_COOKIE } from '@/server/auth/session-cookies';

/**
 * Operator self-test for the name → account → session pipeline.
 *
 * Executes the exact production path (service-role provisioning, GoTrue password grant,
 * `handle_new_user` bootstrap) with a throwaway identity, then deletes it. No tokens are
 * returned and nothing is left behind. Disabled unless AUTH_SELFTEST_KEY is configured.
 */
const PROBE_TIMEOUT_MS = 15_000;

async function step<T>(name: string, work: () => Promise<T>) {
  const started = Date.now();
  try {
    const detail = await work();
    return { name, ok: true, ms: Date.now() - started, detail };
  } catch (err) {
    return {
      name,
      ok: false,
      ms: Date.now() - started,
      error: (err instanceof Error ? err.message : String(err)).slice(0, 200),
    };
  }
}

export async function GET(request: Request) {
  const expected = process.env.AUTH_SELFTEST_KEY;
  const provided = new URL(request.url).searchParams.get('key') ?? '';

  if (!expected) {
    return NextResponse.json({ error: 'not-enabled' }, { status: 404 });
  }
  if (provided !== expected) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const admin = getSupabaseAdminClient();

  const suffix = Date.now().toString(36);
  const name = normalizeIdentityName(`Selftest ${suffix}`);
  const password = `Probe-${suffix}-aA1!`;
  const email = identityEmail(name);

  const results: Array<{ name: string; ok: boolean; ms: number; detail?: unknown; error?: string }> = [];

  if (!admin) {
    return NextResponse.json({ ok: false, error: 'service-role-not-configured' }, { status: 500 });
  }

  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  let userId: string | null = null;
  let accessToken: string | null = null;

  results.push(
    await step('provision-user', async () => {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { username: name, full_name: name, locale: 'en' },
      });
      if (error || !data?.user) throw new Error(error?.message ?? 'no user returned');
      userId = data.user.id;
      return { emailConfirmed: Boolean(data.user.email_confirmed_at) };
    }),
  );

  results.push(
    await step('bootstrap-rows', async () => {
      const { data, error } = await admin
        .from('profiles')
        .select('id, username, locale')
        .eq('id', userId ?? '')
        .maybeSingle();
      if (error || !data) throw new Error(error?.message ?? 'profile missing');

      const { count } = await admin
        .from('workspaces')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', userId ?? '');

      return { username: data.username, workspaces: count ?? 0 };
    }),
  );

  results.push(
    await step('password-signin', async () => {
      const { data, error } = await anon.auth.signInWithPassword({ email, password });
      if (error || !data?.session) throw new Error(error?.message ?? 'no session');
      accessToken = data.session.access_token;
      return { hasAccessToken: Boolean(data.session.access_token), expiresIn: data.session.expires_in };
    }),
  );

  results.push(
    await step('cookie-guard', async () => {
      if (!accessToken) throw new Error('no access token from sign-in');
      // Exactly what /api/me and every other route does with the httpOnly cookie.
      const context = await requireAuth(
        new Request('https://selftest.local/api/me', {
          headers: { cookie: `${SESSION_ACCESS_COOKIE}=${accessToken}` },
        }),
      );
      if (context.userId !== userId) throw new Error('guard resolved a different user');
      return { mode: context.mode, userIdMatches: true };
    }),
  );

  results.push(
    await step('cleanup', async () => {
      const { error } = await admin.auth.admin.deleteUser(userId ?? '');
      if (error) throw new Error(error.message);
      return 'deleted';
    }),
  );

  return NextResponse.json(
    {
      ok: results.every((r) => r.ok),
      transport: 'server-side',
      // Password is never echoed; only the derived internal address shape is reported.
      identityIsHashed: email.endsWith('@id.aurora-workspace.app') && email.startsWith('u'),
      steps: results,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

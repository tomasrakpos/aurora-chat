import { NextResponse } from 'next/server';
import { isSupabaseReachableFromServer } from '@/server/storage/local-fallback';

export async function GET() {
  const supabaseReachable = await isSupabaseReachableFromServer();
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    backendMode: supabaseReachable ? 'supabase' : 'local_sandbox',
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
    // Booleans only — never the values. Confirms name+password signup can provision accounts.
    serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    credentialVaultConfigured: Boolean(process.env.CREDENTIALS_ENCRYPTION_KEY),
  });
}

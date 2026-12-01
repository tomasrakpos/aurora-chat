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
  });
}

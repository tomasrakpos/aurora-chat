import { NextResponse } from 'next/server';
import { requireUser, handleRouteError, jsonError } from '@/lib/api';

/** Enable every detected-free model of a provider in one go. Paid models are never touched. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;
  const { id } = await params;

  const { data: provider } = await supabase.from('providers').select('id').eq('id', id).maybeSingle();
  if (!provider) return jsonError('Provider not found', 404);

  const { data, error } = await supabase
    .from('models')
    .update({ is_enabled: true })
    .eq('provider_id', id)
    .eq('is_free', true)
    .eq('is_enabled', false)
    .select('id');
  if (error) return handleRouteError(error);
  return NextResponse.json({ enabled: data?.length ?? 0 });
}

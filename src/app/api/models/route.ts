import { NextResponse } from 'next/server';
import { requireUser, handleRouteError } from '@/lib/api';

/** All models across the user's enabled providers (for the composer selector). */
export async function GET() {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const { data: providers, error } = await supabase
    .from('providers')
    .select('id, name, type, is_enabled, status, default_model')
    .eq('user_id', user.id);
  if (error) return handleRouteError(error);

  const enabled = (providers ?? []).filter((p) => p.is_enabled);
  const ids = enabled.map((p) => p.id);
  const { data: models } = ids.length
    ? await supabase.from('models').select('id, provider_id, model_id, name, is_custom, is_free, context_window').in('provider_id', ids).eq('is_enabled', true).order('is_free', { ascending: false }).order('model_id')
    : { data: [] };

  const byProvider = new Map<string, any[]>();
  for (const m of models ?? []) {
    const list = byProvider.get(m.provider_id) ?? [];
    list.push(m);
    byProvider.set(m.provider_id, list);
  }

  return NextResponse.json({
    providers: enabled.map((p) => ({
      ...p,
      // A provider is only selectable when it is enabled; the UI additionally
      // warns if status === 'error'.
      selectable: true,
      models: byProvider.get(p.id) ?? []
    }))
  });
}

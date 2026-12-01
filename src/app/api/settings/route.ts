import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, requireUser } from '@/lib/api';

export async function GET() {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle();
  if (error) return handleRouteError(error);
  return NextResponse.json({ settings: data ?? null });
}

const patchSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  locale: z.enum(['en', 'fa']).optional(),
  sidebar_collapsed: z.boolean().optional(),
  default_provider_id: z.string().uuid().nullable().optional(),
  default_model: z.string().trim().max(200).nullable().optional(),
  full_name: z.string().trim().max(120).optional(),
  username: z.string().trim().min(2).max(60).regex(/^[a-zA-Z0-9_\u0600-\u06FF-]+$/, 'Only letters, numbers, Persian characters, dashes and underscores').optional()
});

export async function PATCH(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  try {
    const body = patchSchema.parse(await request.json());
    const { full_name, username, ...settings } = body;

    if (Object.keys(settings).length > 0) {
      const { error } = await supabase
        .from('user_settings')
        .upsert({ user_id: user.id, ...settings, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw error;
    }
    if (full_name !== undefined || username !== undefined) {
      const profileUpdate: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (full_name !== undefined) profileUpdate.full_name = full_name;
      if (username !== undefined) profileUpdate.username = username;
      const { error } = await supabase.from('profiles').update(profileUpdate).eq('id', user.id);
      if (error) throw error;
    }
    if (body.locale) {
      await supabase.from('profiles').update({ locale: body.locale }).eq('id', user.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

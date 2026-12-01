import crypto from 'node:crypto';
import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';
import type { Locale, Profile, ThemeMode, UserSettings, Workspace } from '@/types/domain';

export interface MePayload {
  profile: Profile;
  settings: UserSettings;
  workspaces: Workspace[];
}

export async function ensureUserBootstrapped(ctx: AuthenticatedContext): Promise<MePayload> {
  const now = new Date().toISOString();
  const defaultUsername = ctx.email ? ctx.email.split('@')[0] ?? 'user' : `user_${ctx.userId.slice(0, 6)}`;

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const sb = ctx.supabase;

    let { data: profile } = await sb.from('profiles').select('*').eq('id', ctx.userId).maybeSingle();
    if (!profile) {
      const insertClient = ctx.admin ?? sb;
      const { data: created } = await insertClient
        .from('profiles')
        .upsert(
          {
            id: ctx.userId,
            username: `${defaultUsername}_${ctx.userId.slice(0, 4)}`,
            full_name: defaultUsername,
            locale: 'en',
          },
          { onConflict: 'id' },
        )
        .select('*')
        .single();
      profile = created;
    }

    let { data: settings } = await sb
      .from('user_settings')
      .select('*')
      .eq('user_id', ctx.userId)
      .maybeSingle();

    if (!settings) {
      const { data: createdSettings } = await sb
        .from('user_settings')
        .upsert({ user_id: ctx.userId, theme: 'dark', locale: 'en', sidebar_collapsed: false })
        .select('*')
        .single();
      settings = createdSettings;
    }

    let { data: workspaces } = await sb
      .from('workspaces')
      .select('*')
      .order('created_at', { ascending: true });

    if (!workspaces || workspaces.length === 0) {
      const { data: ws, error: wsErr } = await sb
        .from('workspaces')
        .insert({
          name: 'Personal Workspace',
          owner_id: ctx.userId,
          color: '#8B8B93',
        })
        .select('*')
        .single();

      if (!wsErr && ws) {
        await sb.from('workspace_members').upsert({
          workspace_id: ws.id,
          user_id: ctx.userId,
          role: 'owner',
        });
        workspaces = [ws];
      } else {
        workspaces = [];
      }
    }

    return {
      profile: {
        id: ctx.userId,
        email: ctx.email,
        username: profile?.username ?? defaultUsername,
        full_name: profile?.full_name ?? defaultUsername,
        avatar_url: profile?.avatar_url ?? null,
        locale: (profile?.locale as Locale) ?? 'en',
        created_at: profile?.created_at ?? now,
        updated_at: profile?.updated_at ?? now,
      },
      settings: {
        user_id: ctx.userId,
        theme: (settings?.theme as ThemeMode) ?? 'dark',
        locale: (settings?.locale as Locale) ?? 'en',
        sidebar_collapsed: Boolean(settings?.sidebar_collapsed),
        default_provider_id: settings?.default_provider_id ?? null,
        default_model: settings?.default_model ?? null,
        created_at: settings?.created_at ?? now,
        updated_at: settings?.updated_at ?? now,
      },
      workspaces: (workspaces ?? []).map((w) => ({
        id: w.id,
        name: w.name,
        description: w.description ?? null,
        owner_id: w.owner_id,
        default_provider_id: w.default_provider_id ?? null,
        default_model: w.default_model ?? null,
        color: w.color ?? '#8B8B93',
        settings: (w.settings as Record<string, unknown>) ?? {},
        created_at: w.created_at,
        updated_at: w.updated_at,
      })),
    };
  }

  // Local dev/test store
  const db = readLocalDb();
  let mutated = false;

  let profile = db.profiles.find((p) => p.id === ctx.userId);
  if (!profile) {
    profile = {
      id: ctx.userId,
      email: ctx.email,
      username: defaultUsername,
      full_name: defaultUsername,
      avatar_url: null,
      locale: 'en',
      created_at: now,
      updated_at: now,
    };
    db.profiles.push(profile);
    mutated = true;
  } else if (ctx.email && !profile.email) {
    profile.email = ctx.email;
  }

  let settings = db.user_settings.find((s) => s.user_id === ctx.userId);
  if (!settings) {
    settings = {
      user_id: ctx.userId,
      theme: 'dark',
      locale: 'en',
      sidebar_collapsed: false,
      default_provider_id: null,
      default_model: null,
      created_at: now,
      updated_at: now,
    };
    db.user_settings.push(settings);
    mutated = true;
  }

  const memberWsIds = new Set(
    db.workspace_members.filter((m) => m.user_id === ctx.userId).map((m) => m.workspace_id),
  );
  let workspaces = db.workspaces.filter((w) => w.owner_id === ctx.userId || memberWsIds.has(w.id));

  if (workspaces.length === 0) {
    const ws: Workspace = {
      id: crypto.randomUUID(),
      name: 'Personal Workspace',
      description: 'Default workspace',
      owner_id: ctx.userId,
      default_provider_id: null,
      default_model: null,
      color: '#8B8B93',
      settings: {},
      created_at: now,
      updated_at: now,
    };
    db.workspaces.push(ws);
    db.workspace_members.push({
      workspace_id: ws.id,
      user_id: ctx.userId,
      role: 'owner',
      joined_at: now,
    });
    workspaces = [ws];
    mutated = true;
  }

  if (mutated) writeLocalDb(db);

  return { profile, settings, workspaces };
}

export async function updateMe(
  ctx: AuthenticatedContext,
  input: {
    username?: string;
    fullName?: string | null;
    theme?: ThemeMode;
    locale?: Locale;
    sidebarCollapsed?: boolean;
    defaultProviderId?: string | null;
    defaultModel?: string | null;
  },
): Promise<MePayload> {
  await ensureUserBootstrapped(ctx);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase' && ctx.supabase) {
    const sb = ctx.supabase;
    const profilePatch: Record<string, unknown> = { updated_at: now };
    if (input.username !== undefined) profilePatch.username = input.username;
    if (input.fullName !== undefined) profilePatch.full_name = input.fullName;
    if (input.locale !== undefined) profilePatch.locale = input.locale;

    if (Object.keys(profilePatch).length > 1) {
      const { error } = await sb.from('profiles').update(profilePatch).eq('id', ctx.userId);
      if (error) throw new AppError('VALIDATION_ERROR', error.message, 400);
    }

    const settingsPatch: Record<string, unknown> = { updated_at: now };
    if (input.theme !== undefined) settingsPatch.theme = input.theme;
    if (input.locale !== undefined) settingsPatch.locale = input.locale;
    if (input.sidebarCollapsed !== undefined) settingsPatch.sidebar_collapsed = input.sidebarCollapsed;
    if (input.defaultProviderId !== undefined) settingsPatch.default_provider_id = input.defaultProviderId;
    if (input.defaultModel !== undefined) settingsPatch.default_model = input.defaultModel;

    if (Object.keys(settingsPatch).length > 1) {
      const { error } = await sb.from('user_settings').update(settingsPatch).eq('user_id', ctx.userId);
      if (error) throw new AppError('VALIDATION_ERROR', error.message, 400);
    }

    return ensureUserBootstrapped(ctx);
  }

  const db = readLocalDb();
  const profile = db.profiles.find((p) => p.id === ctx.userId);
  if (profile) {
    if (input.username !== undefined) profile.username = input.username;
    if (input.fullName !== undefined) profile.full_name = input.fullName;
    if (input.locale !== undefined) profile.locale = input.locale;
    profile.updated_at = now;
  }
  const settings = db.user_settings.find((s) => s.user_id === ctx.userId);
  if (settings) {
    if (input.theme !== undefined) settings.theme = input.theme;
    if (input.locale !== undefined) settings.locale = input.locale;
    if (input.sidebarCollapsed !== undefined) settings.sidebar_collapsed = input.sidebarCollapsed;
    if (input.defaultProviderId !== undefined) settings.default_provider_id = input.defaultProviderId;
    if (input.defaultModel !== undefined) settings.default_model = input.defaultModel;
    settings.updated_at = now;
  }
  writeLocalDb(db);
  return ensureUserBootstrapped(ctx);
}

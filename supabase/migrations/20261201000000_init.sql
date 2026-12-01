-- ============================================================
--  AURORA WORKSPACE — initial schema
--  Enterprise AI Agent Workspace
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- profiles
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  locale text not null default 'en' check (locale in ('en','fa')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- workspaces & members
-- ------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  default_provider_id uuid,
  default_model text,
  color text not null default '#8B8B93',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspaces_owner_idx on public.workspaces(owner_id);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists workspace_members_user_idx on public.workspace_members(user_id);

-- ------------------------------------------------------------
-- providers & credentials & models
-- ------------------------------------------------------------
create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  type text not null check (type in (
    'openai','anthropic','gemini','openrouter','deepseek','groq','together',
    'mistral','ollama','openai_compatible','custom'
  )),
  base_url text check (char_length(base_url) <= 500),
  default_model text,
  organization_id text,
  project_id text,
  custom_headers jsonb not null default '{}'::jsonb,
  description text,
  is_enabled boolean not null default true,
  status text not null default 'unknown' check (status in ('unknown','operational','error','testing')),
  last_tested_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists providers_user_idx on public.providers(user_id);

-- Provider credentials are AES-256-GCM encrypted at rest.
-- Never exposed to the anon/authenticated client roles.
create table if not exists public.provider_credentials (
  provider_id uuid primary key references public.providers(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  model_id text not null check (char_length(model_id) between 1 and 200),
  name text,
  context_window integer,
  is_custom boolean not null default false,
  capabilities jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (provider_id, model_id)
);
create index if not exists models_provider_idx on public.models(provider_id);

-- ------------------------------------------------------------
-- agents
-- ------------------------------------------------------------
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  avatar jsonb not null default '{"icon":"sparkles","tint":"graphite"}'::jsonb,
  system_instructions text not null default '',
  provider_id uuid references public.providers(id) on delete set null,
  model text,
  temperature real not null default 0.7 check (temperature >= 0 and temperature <= 2),
  max_tokens integer not null default 2048 check (max_tokens between 1 and 200000),
  tools jsonb not null default '[]'::jsonb,
  knowledge jsonb not null default '[]'::jsonb,
  memory_setting text not null default 'conversation' check (memory_setting in ('none','conversation')),
  permissions jsonb not null default '{"allowWeb":false,"allowFiles":true}'::jsonb,
  status text not null default 'active' check (status in ('active','paused','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agents_user_idx on public.agents(user_id);
create index if not exists agents_workspace_idx on public.agents(workspace_id);

-- ------------------------------------------------------------
-- conversations & messages
-- ------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null default 'New conversation',
  agent_id uuid references public.agents(id) on delete set null,
  pinned boolean not null default false,
  archived boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_workspace_idx on public.conversations(workspace_id, updated_at desc);
create index if not exists conversations_pinned_idx on public.conversations(workspace_id, pinned) where archived = false;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system','tool')),
  content text not null default '',
  provider_id uuid references public.providers(id) on delete set null,
  model text,
  status text not null default 'complete' check (status in ('streaming','complete','error','cancelled')),
  prompt_tokens integer,
  completion_tokens integer,
  duration_ms integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);

-- ------------------------------------------------------------
-- agent executions & events
-- ------------------------------------------------------------
create table if not exists public.agent_executions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  task text not null,
  status text not null default 'queued' check (status in (
    'queued','initializing','planning','executing','using_tool','processing',
    'waiting_for_user','completed','failed','cancelled'
  )),
  current_step text,
  progress integer not null default 0 check (progress between 0 and 100),
  result text,
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists agent_executions_user_idx on public.agent_executions(user_id, created_at desc);
create index if not exists agent_executions_agent_idx on public.agent_executions(agent_id);

create table if not exists public.execution_events (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid not null references public.agent_executions(id) on delete cascade,
  seq integer not null,
  type text not null check (type in ('status','plan','step','tool_call','tool_result','log','error','complete')),
  label text not null,
  detail text,
  created_at timestamptz not null default now(),
  unique (execution_id, seq)
);
create index if not exists execution_events_exec_idx on public.execution_events(execution_id, seq);

-- ------------------------------------------------------------
-- files
-- ------------------------------------------------------------
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  storage_path text not null,
  extracted_text text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists files_user_idx on public.files(user_id, created_at desc);

-- ------------------------------------------------------------
-- suggestions
-- ------------------------------------------------------------
create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  text text not null,
  action jsonb not null default '{}'::jsonb,
  status text not null default 'shown' check (status in ('shown','accepted','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists suggestions_user_idx on public.suggestions(user_id, created_at desc);

-- ------------------------------------------------------------
-- usage & audit
-- ------------------------------------------------------------
create table if not exists public.usage_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid references public.providers(id) on delete set null,
  model text,
  conversation_id uuid references public.conversations(id) on delete set null,
  execution_id uuid references public.agent_executions(id) on delete set null,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  estimated_cost_usd numeric(12,6),
  duration_ms integer,
  status text not null default 'success' check (status in ('success','error','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists usage_records_user_idx on public.usage_records(user_id, created_at desc);
create index if not exists usage_records_provider_idx on public.usage_records(provider_id);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_user_idx on public.audit_logs(user_id, created_at desc);

-- ------------------------------------------------------------
-- user settings
-- ------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  locale text not null default 'en' check (locale in ('en','fa')),
  sidebar_collapsed boolean not null default false,
  default_provider_id uuid references public.providers(id) on delete set null,
  default_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
--  Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.providers enable row level security;
alter table public.provider_credentials enable row level security;
alter table public.models enable row level security;
alter table public.agents enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.agent_executions enable row level security;
alter table public.execution_events enable row level security;
alter table public.files enable row level security;
alter table public.suggestions enable row level security;
alter table public.usage_records enable row level security;
alter table public.audit_logs enable row level security;
alter table public.user_settings enable row level security;

-- helper: is the current user a member of a workspace?
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws and user_id = auth.uid()
  );
$$;

-- profiles
create policy profiles_select on public.profiles for select using (true);
create policy profiles_update on public.profiles for update using (auth.uid() = id);

-- workspaces
create policy workspaces_select on public.workspaces for select using (public.is_workspace_member(id));
create policy workspaces_insert on public.workspaces for insert with check (auth.uid() = owner_id);
create policy workspaces_update on public.workspaces for update using (public.is_workspace_member(id));
create policy workspaces_delete on public.workspaces for delete using (auth.uid() = owner_id);

-- workspace_members
create policy members_select on public.workspace_members for select using (public.is_workspace_member(workspace_id));
create policy members_insert on public.workspace_members for insert with check (
  auth.uid() = user_id
  or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
);
create policy members_delete on public.workspace_members for delete using (
  auth.uid() = user_id
  or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
);

-- providers (owner-only)
create policy providers_all on public.providers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- provider_credentials: no client access at all; server uses service role
create policy credentials_deny on public.provider_credentials for all
  using (false) with check (false);

-- models follow provider ownership
create policy models_select on public.models for select using (
  exists (select 1 from public.providers p where p.id = provider_id and p.user_id = auth.uid())
);
create policy models_write on public.models for all using (
  exists (select 1 from public.providers p where p.id = provider_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from public.providers p where p.id = provider_id and p.user_id = auth.uid())
);

-- agents (owner-only)
create policy agents_all on public.agents for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- conversations (workspace scope)
create policy conversations_select on public.conversations for select using (public.is_workspace_member(workspace_id));
create policy conversations_insert on public.conversations for insert with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());
create policy conversations_update on public.conversations for update using (public.is_workspace_member(workspace_id));
create policy conversations_delete on public.conversations for delete using (created_by = auth.uid() or public.is_workspace_member(workspace_id));

-- messages (via conversation → workspace membership)
create policy messages_select on public.messages for select using (
  exists (select 1 from public.conversations c where c.id = conversation_id and public.is_workspace_member(c.workspace_id))
);
create policy messages_insert on public.messages for insert with check (
  exists (select 1 from public.conversations c where c.id = conversation_id and public.is_workspace_member(c.workspace_id))
);
create policy messages_update on public.messages for update using (
  exists (select 1 from public.conversations c where c.id = conversation_id and public.is_workspace_member(c.workspace_id))
);
create policy messages_delete on public.messages for delete using (
  exists (select 1 from public.conversations c where c.id = conversation_id and public.is_workspace_member(c.workspace_id))
);

-- executions (owner)
create policy executions_select on public.agent_executions for select using (auth.uid() = user_id);
create policy executions_insert on public.agent_executions for insert with check (auth.uid() = user_id);
create policy executions_update on public.agent_executions for update using (auth.uid() = user_id);
create policy executions_delete on public.agent_executions for delete using (auth.uid() = user_id);

create policy execution_events_select on public.execution_events for select using (
  exists (select 1 from public.agent_executions e where e.id = execution_id and e.user_id = auth.uid())
);
create policy execution_events_insert on public.execution_events for insert with check (
  exists (select 1 from public.agent_executions e where e.id = execution_id and e.user_id = auth.uid())
);

-- files (owner)
create policy files_all on public.files for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- suggestions (owner)
create policy suggestions_select on public.suggestions for select using (auth.uid() = user_id);
create policy suggestions_insert on public.suggestions for insert with check (auth.uid() = user_id);
create policy suggestions_update on public.suggestions for update using (auth.uid() = user_id);
create policy suggestions_delete on public.suggestions for delete using (auth.uid() = user_id);

-- usage (owner read)
create policy usage_select on public.usage_records for select using (auth.uid() = user_id);
create policy usage_insert on public.usage_records for insert with check (auth.uid() = user_id);

-- audit (owner read; writes via service role)
create policy audit_select on public.audit_logs for select using (auth.uid() = user_id);

-- user_settings
create policy settings_all on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
--  New-user bootstrap: profile + default workspace + settings
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ws_id uuid;
begin
  insert into public.profiles (id, username, full_name, locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'locale', 'en')
  )
  on conflict (id) do nothing;

  insert into public.workspaces (name, owner_id)
  values ('Personal Workspace', new.id)
  returning id into ws_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (ws_id, new.id, 'owner');

  insert into public.user_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- storage bucket for uploads (private)
insert into storage.buckets (id, name, public)
values ('workspace-files', 'workspace-files', false)
on conflict (id) do nothing;

create policy "files_read_own" on storage.objects for select using (
  bucket_id = 'workspace-files' and auth.uid()::text = (storage.foldername(name))[1]
);
create policy "files_insert_own" on storage.objects for insert with check (
  bucket_id = 'workspace-files' and auth.uid()::text = (storage.foldername(name))[1]
);
create policy "files_delete_own" on storage.objects for delete using (
  bucket_id = 'workspace-files' and auth.uid()::text = (storage.foldername(name))[1]
);

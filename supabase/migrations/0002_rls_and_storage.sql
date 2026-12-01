-- ============================================================================
-- Migration 0002: Row Level Security (RLS), Auth Bootstrap Trigger & Storage
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_workspace_member(ws_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = ws_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.workspaces
    WHERE id = ws_id AND owner_id = auth.uid()
  );
$$;

-- Enable RLS across all 17 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_insert ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Providers & Models
CREATE POLICY providers_all ON public.providers
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Provider Credentials: DENY ALL public/authenticated access; strictly server-side service_role only
CREATE POLICY credentials_deny ON public.provider_credentials
  FOR ALL USING (false) WITH CHECK (false);

CREATE POLICY models_all ON public.models
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = models.provider_id AND p.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = models.provider_id AND p.user_id = auth.uid()));

-- Workspaces & Members
CREATE POLICY workspaces_select ON public.workspaces FOR SELECT USING (public.is_workspace_member(id));
CREATE POLICY workspaces_insert ON public.workspaces FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY workspaces_update ON public.workspaces FOR UPDATE USING (public.is_workspace_member(id));
CREATE POLICY workspaces_delete ON public.workspaces FOR DELETE USING (auth.uid() = owner_id);

CREATE POLICY members_select ON public.workspace_members FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY members_insert ON public.workspace_members FOR INSERT WITH CHECK (
  auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = workspace_id AND w.owner_id = auth.uid())
);
CREATE POLICY members_delete ON public.workspace_members FOR DELETE USING (
  auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = workspace_id AND w.owner_id = auth.uid())
);

-- Agents & Agent Tools
CREATE POLICY agents_all ON public.agents
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY agent_tools_all ON public.agent_tools
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.agents a WHERE a.id = agent_tools.agent_id AND a.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.agents a WHERE a.id = agent_tools.agent_id AND a.user_id = auth.uid()));

-- Conversations & Messages
CREATE POLICY conversations_select ON public.conversations FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY conversations_insert ON public.conversations FOR INSERT WITH CHECK (
  public.is_workspace_member(workspace_id) AND created_by = auth.uid()
);
CREATE POLICY conversations_update ON public.conversations FOR UPDATE USING (public.is_workspace_member(workspace_id));
CREATE POLICY conversations_delete ON public.conversations FOR DELETE USING (
  created_by = auth.uid() OR public.is_workspace_member(workspace_id)
);

CREATE POLICY messages_all ON public.messages
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = messages.conversation_id AND public.is_workspace_member(c.workspace_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = messages.conversation_id AND public.is_workspace_member(c.workspace_id)));

-- Executions & Events
CREATE POLICY executions_all ON public.agent_executions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY execution_events_select ON public.execution_events
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.agent_executions e WHERE e.id = execution_events.execution_id AND e.user_id = auth.uid()));
CREATE POLICY execution_events_insert ON public.execution_events
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.agent_executions e WHERE e.id = execution_events.execution_id AND e.user_id = auth.uid()));

-- Files, Suggestions, Usage, Settings, Audit
CREATE POLICY files_all ON public.files FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY suggestions_all ON public.suggestions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY usage_select ON public.usage_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY usage_insert ON public.usage_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY settings_all ON public.user_settings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY audit_select ON public.audit_logs FOR SELECT USING (auth.uid() = user_id);

-- Automatic Onboarding Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ws_id uuid;
BEGIN
  INSERT INTO public.profiles (id, username, full_name, locale)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data ->> 'locale', 'en')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (name, owner_id)
  VALUES ('Personal Workspace', NEW.id)
  RETURNING id INTO ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (ws_id, NEW.id, 'owner');

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Private Storage Bucket for Documents & Images
INSERT INTO storage.buckets (id, name, public)
VALUES ('workspace-files', 'workspace-files', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY files_read_own ON storage.objects FOR SELECT
  USING (bucket_id = 'workspace-files' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY files_insert_own ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'workspace-files' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY files_delete_own ON storage.objects FOR DELETE
  USING (bucket_id = 'workspace-files' AND auth.uid()::text = (storage.foldername(name))[1]);

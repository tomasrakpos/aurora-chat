-- Free/paid model classification + per-model enable flag.
-- is_free: detected (provider pricing when available, otherwise heuristics)
-- is_enabled: what the composer selector may offer. Paid models start disabled
--             and can be enabled one-by-one by the user.

alter table public.models
  add column if not exists is_free boolean not null default false;

alter table public.models
  add column if not exists is_enabled boolean not null default false;

create index if not exists models_provider_enabled_idx
  on public.models (provider_id, is_enabled);

-- Backfill: models whose id carries an explicit "free" segment (e.g. OpenRouter
-- ":free" variants) are treated as free; manually curated custom models stay
-- enabled; everything else starts disabled.
update public.models
   set is_free = true
 where model_id ~* '(^|[^a-z0-9])free($|[^a-z0-9])';

update public.models
   set is_enabled = (is_free or is_custom);

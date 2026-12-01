-- Vocaly : section Paramètres (notifications, horaires de l'agent, confidentialité, équipe).
-- À exécuter une fois dans l'éditeur SQL de Supabase. Idempotent.

-- 1. Réglages de l'entreprise (notifications, horaires de l'agent, conservation des données).
alter table public.businesses add column if not exists settings jsonb not null default '{}'::jsonb;

-- 2. Rôles d'équipe : owner (propriétaire), admin (gestion), viewer (lecture seule).
--    L'ancien rôle « member » vaut « admin ».
update public.business_members set role = 'admin' where role = 'member';
alter table public.business_members drop constraint if exists business_members_role_check;
alter table public.business_members add constraint business_members_role_check check (role in ('owner', 'admin', 'viewer'));

-- Entreprises que l'utilisateur connecté peut modifier (lecture seule exclue).
create or replace function public.my_editable_business_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select business_id from public.business_members where user_id = auth.uid() and role in ('owner', 'admin')
$$;

-- 3. Écritures réservées aux rôles owner / admin.
drop policy if exists "members update business" on public.businesses;
create policy "members update business" on public.businesses
  for update using (id in (select public.my_editable_business_ids())) with check (id in (select public.my_editable_business_ids()));

drop policy if exists "members manage agent" on public.agents;
drop policy if exists "members read agent" on public.agents;
drop policy if exists "editors write agent" on public.agents;
create policy "members read agent" on public.agents
  for select using (business_id in (select public.my_business_ids()));
create policy "editors write agent" on public.agents
  for all using (business_id in (select public.my_editable_business_ids()))
  with check (business_id in (select public.my_editable_business_ids()));

drop policy if exists "members add versions" on public.agent_versions;
create policy "members add versions" on public.agent_versions
  for insert with check (agent_id in (select id from public.agents where business_id in (select public.my_editable_business_ids())));

drop policy if exists "members manage knowledge" on public.knowledge_sources;
drop policy if exists "members read knowledge" on public.knowledge_sources;
drop policy if exists "editors write knowledge" on public.knowledge_sources;
create policy "members read knowledge" on public.knowledge_sources
  for select using (agent_id in (select id from public.agents where business_id in (select public.my_business_ids())));
create policy "editors write knowledge" on public.knowledge_sources
  for all using (agent_id in (select id from public.agents where business_id in (select public.my_editable_business_ids())))
  with check (agent_id in (select id from public.agents where business_id in (select public.my_editable_business_ids())));

drop policy if exists "members update calls" on public.calls;
create policy "members update calls" on public.calls
  for update using (business_id in (select public.my_editable_business_ids())) with check (business_id in (select public.my_editable_business_ids()));

drop policy if exists "members update questions" on public.unanswered_questions;
create policy "members update questions" on public.unanswered_questions
  for update using (business_id in (select public.my_editable_business_ids()));

drop policy if exists "members upload knowledge files" on storage.objects;
create policy "members upload knowledge files" on storage.objects
  for insert with check (bucket_id = 'knowledge' and (storage.foldername(name))[1]::uuid in (select public.my_editable_business_ids()));
drop policy if exists "members delete knowledge files" on storage.objects;
create policy "members delete knowledge files" on storage.objects
  for delete using (bucket_id = 'knowledge' and (storage.foldername(name))[1]::uuid in (select public.my_editable_business_ids()));

-- 4. Invitations d'équipe. Créées et acceptées par le serveur (clé service) ; les membres les lisent.
create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'viewer')),
  token text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz
);
create index if not exists team_invites_business_idx on public.team_invites(business_id);
alter table public.team_invites enable row level security;
drop policy if exists "members read invites" on public.team_invites;
create policy "members read invites" on public.team_invites
  for select using (business_id in (select public.my_business_ids()));

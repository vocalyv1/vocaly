-- Vocaly : agenda des demandes de rendez-vous (statut à valider / validé / refusé).
-- À exécuter une fois dans l'éditeur SQL de Supabase. Idempotent.
alter table public.calls add column if not exists appointment_status text
  check (appointment_status in ('to_confirm', 'confirmed', 'declined'));
create index if not exists calls_appointment_idx on public.calls(business_id, appointment_at) where appointment_status is not null;

-- Les demandes déjà reçues apparaissent « à valider » dans l'agenda.
update public.calls set appointment_status = 'to_confirm'
  where has_appointment_request and appointment_status is null;

-- Les membres (gestion) peuvent valider, refuser ou déplacer une demande. La RLS limite déjà aux rôles qui modifient.
grant update (appointment_status, appointment_at) on public.calls to authenticated;

-- Seuls les rôles « propriétaire » et « gestion » valident ou refusent (pas la lecture seule).
drop policy if exists "editors update appointments" on public.calls;
drop policy if exists "members update calls" on public.calls;
create policy "members update calls" on public.calls
  for update using (business_id in (select public.my_editable_business_ids())) with check (business_id in (select public.my_editable_business_ids()));

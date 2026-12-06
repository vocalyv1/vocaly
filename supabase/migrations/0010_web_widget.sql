-- Vocaly : agent vocal sur le site web du client (forfaits Essentiel et Pro).
-- À exécuter une fois dans l'éditeur SQL de Supabase. Idempotent.
-- Les conversations du widget (calls.channel = 'web') consomment les minutes du forfait, comme les appels.

create or replace function public.record_call_usage(p_call_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  c record;
  s public.subscriptions;
  secs int;
  new_start timestamptz;
begin
  update public.calls set usage_recorded = true
    where id = p_call_id and usage_recorded = false and channel in ('phone', 'web') and coalesce(is_test, false) = false
    returning business_id, coalesce(duration_seconds, 0) as d into c;
  if not found then return 0; end if;
  secs := c.d;

  select * into s from public.subscriptions where business_id = c.business_id for update;
  if not found then return secs; end if;

  new_start := coalesce(s.usage_period_start, now());
  while now() >= new_start + interval '1 month' loop
    new_start := new_start + interval '1 month';
  end loop;
  if s.usage_period_start is distinct from new_start then
    update public.subscriptions set usage_period_start = new_start, seconds_used = 0, minutes_used = 0 where business_id = c.business_id;
    s.seconds_used := 0;
  end if;

  -- Les minutes du forfait partent d'abord, puis les recharges.
  if s.seconds_used + secs > s.minutes_included * 60 then
    update public.subscriptions set
      extra_seconds = greatest(0, extra_seconds - (s.seconds_used + secs - greatest(s.seconds_used, s.minutes_included * 60))),
      seconds_used = s.seconds_used + secs, minutes_used = ceil((s.seconds_used + secs) / 60.0), updated_at = now()
      where business_id = c.business_id;
  else
    update public.subscriptions set seconds_used = s.seconds_used + secs, minutes_used = ceil((s.seconds_used + secs) / 60.0), updated_at = now()
      where business_id = c.business_id;
  end if;
  return secs;
end $$;

revoke all on function public.record_call_usage(uuid) from public, anon, authenticated;
grant execute on function public.record_call_usage(uuid) to service_role;

-- La colonne vient de 0008 ; on la crée ici aussi au cas où 0008 n'a pas été exécutée.
alter table public.businesses add column if not exists settings jsonb not null default '{}'::jsonb;

-- Recherche rapide du widget par sa clé publique (businesses.settings.webWidget.key).
create index if not exists businesses_widget_key_idx on public.businesses ((settings->'webWidget'->>'key'));

-- Product measurement (trust plan, week 2): anonymous app events.
-- No account, name, e-mail, location or device id: only a random install code made by the
-- app (crypto.randomUUID, kept in the phone's storage), the event name, the app version
-- and a few small fields. Written only through log_event; nobody can read it with the
-- public key (RLS on, no policies). Rows older than 400 days are dropped by log_event.

create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  install_id uuid not null,
  event text not null,
  props jsonb not null default '{}'::jsonb,
  app_version text,
  created_at timestamptz not null default now()
);

alter table public.app_events enable row level security;

create index if not exists app_events_event_time on public.app_events (event, created_at);
create index if not exists app_events_install_time on public.app_events (install_id, created_at);

create or replace function public.log_event(p_install uuid, p_event text, p_props jsonb default '{}'::jsonb, p_version text default null)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if p_install is null then return; end if;
  if p_event not in (
    'open', 'first_like', 'decision', 'directions', 'table_create', 'table_join',
    'home_cook_tap', 'home_cook_answer'
  ) then
    return;
  end if;
  if p_props is null or jsonb_typeof(p_props) <> 'object' or length(p_props::text) > 300 then
    p_props := '{}'::jsonb;
  end if;
  -- flood guard: at most 120 events per install per hour
  if (select count(*) from public.app_events
      where install_id = p_install and created_at > now() - interval '1 hour') >= 120 then
    return;
  end if;
  insert into public.app_events (install_id, event, props, app_version)
  values (p_install, p_event, p_props, left(p_version, 20));
  -- keep the table small
  if random() < 0.01 then
    delete from public.app_events where created_at < now() - interval '400 days';
  end if;
end;
$function$;

revoke all on function public.log_event(uuid, text, jsonb, text) from public;
grant execute on function public.log_event(uuid, text, jsonb, text) to anon, authenticated;

-- Weekly numbers for the plan (run in the SQL editor; not callable from the app).
create or replace view public.app_metrics_weekly
with (security_invoker = true) as
with first_seen as (
  select install_id, min(created_at) as first_at from public.app_events group by install_id
)
select
  date_trunc('week', f.first_at)::date as cohort_week,
  count(*) as new_installs,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'first_like')) as liked,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'decision'
                                  and e.created_at < f.first_at + interval '1 day')) as decided_first_day,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'directions')) as directions,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'table_create')) as table_creators,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'table_join')) as table_joiners,
  count(*) filter (where exists (select 1 from public.app_events e where e.install_id = f.install_id and e.event = 'open'
                                  and e.created_at between f.first_at + interval '7 days' and f.first_at + interval '14 days')) as returned_week_2
from first_seen f
group by 1
order by 1 desc;
revoke all on public.app_metrics_weekly from anon, authenticated;

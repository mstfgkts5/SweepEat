-- Every phone gets Kaydırak Plus free for its first 7 days. The server keeps the start and end,
-- so reinstalling the app, clearing its data or changing the phone's clock does not restart it.
-- The phone is known only by a keyed hash; the device ID itself is never stored.

alter table public.plus_campaign
  add column trial_active boolean not null default true,
  add column trial_days integer not null default 7 check (trial_days between 1 and 366);

create table public.plus_trials (
  device_fingerprint text primary key,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index plus_trials_starts_at_idx on public.plus_trials (starts_at);
alter table public.plus_trials enable row level security;
revoke all on public.plus_trials from anon, authenticated;

-- true once the gift month has been moved behind a running trial (done at most once)
alter table public.plus_gifts add column after_trial boolean not null default false;

-- p_device is a SHA-256 made on the phone; it is hashed again here with the secret key.
create or replace function public.device_fingerprint(p_device text)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select case when p_device ~ '^[0-9a-f]{64}$'
    then encode(extensions.hmac(p_device, c.secret, 'sha256'), 'hex') end
  from public.plus_campaign c;
$$;
revoke all on function public.device_fingerprint(text) from public, anon, authenticated;

-- Starts this phone's trial the first time, afterwards returns the same dates.
-- status: active | ended | off
create or replace function public.plus_trial(p_device text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_print text := public.device_fingerprint(p_device);
  v_campaign public.plus_campaign%rowtype;
  v_trial public.plus_trials%rowtype;
begin
  if v_print is null then
    raise exception 'bad_device';
  end if;
  select * into v_trial from public.plus_trials where device_fingerprint = v_print;
  if not found then
    select * into v_campaign from public.plus_campaign;
    -- flood guard: at most 20000 new phones a day
    if not v_campaign.trial_active
      or (select count(*) from public.plus_trials where starts_at > now() - interval '1 day') >= 20000 then
      return jsonb_build_object('status', 'off', 'now', now());
    end if;
    insert into public.plus_trials (device_fingerprint, ends_at)
    values (v_print, now() + make_interval(days => v_campaign.trial_days))
    on conflict (device_fingerprint) do nothing;
    select * into v_trial from public.plus_trials where device_fingerprint = v_print;
  end if;
  return jsonb_build_object(
    'status', case when v_trial.ends_at > now() then 'active' else 'ended' end,
    'starts_at', v_trial.starts_at,
    'ends_at', v_trial.ends_at,
    'now', now()
  );
end;
$$;
revoke all on function public.plus_trial(text) from public;
grant execute on function public.plus_trial(text) to anon, authenticated;

-- The gift month now starts when the phone's trial ends (7 + 30 days). The e-mail link may open
-- in a browser and take the gift there first, so the move can also happen on a later call.
drop function public.claim_plus_gift();
create function public.claim_plus_gift(p_device text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user auth.users%rowtype;
  v_campaign public.plus_campaign%rowtype;
  v_gift public.plus_gifts%rowtype;
  v_trial public.plus_trials%rowtype;
  v_email text;
  v_print text;
begin
  select * into v_user from auth.users where id = (select auth.uid());
  if not found or v_user.email is null or v_user.email_confirmed_at is null then
    return jsonb_build_object('status', 'not_eligible', 'now', now());
  end if;

  -- one at a time, so the 100th place is never given twice
  perform pg_advisory_xact_lock(hashtext('plus_gifts'));
  select * into v_campaign from public.plus_campaign;

  -- name+anything@... is the same mailbox; Gmail also ignores dots
  v_email := regexp_replace(lower(trim(v_user.email)), '\+[^@]*@', '@');
  v_email := regexp_replace(v_email, '@googlemail\.com$', '@gmail.com');
  if v_email like '%@gmail.com' then
    v_email := replace(split_part(v_email, '@', 1), '.', '') || '@gmail.com';
  end if;
  v_print := encode(extensions.hmac(v_email, v_campaign.secret, 'sha256'), 'hex');

  select * into v_gift from public.plus_gifts where user_id = v_user.id;
  if not found then
    select * into v_gift from public.plus_gifts where email_fingerprint = v_print;
    if found and v_gift.user_id is not null then
      return jsonb_build_object('status', 'not_eligible', 'now', now());
    elsif found then
      -- deleted and re-created account: only what is left of the first gift
      update public.plus_gifts set user_id = v_user.id where email_fingerprint = v_print;
    end if;
  end if;

  if v_gift.email_fingerprint is null then
    if not v_campaign.active or v_user.created_at < v_campaign.accounts_from then
      return jsonb_build_object('status', 'not_eligible', 'now', now());
    end if;
    if (select count(*) from public.plus_gifts) >= v_campaign.max_people then
      return jsonb_build_object('status', 'full', 'now', now());
    end if;
    insert into public.plus_gifts (email_fingerprint, user_id, ends_at)
    values (v_print, v_user.id, now() + make_interval(days => v_campaign.gift_days))
    returning * into v_gift;
  end if;

  if not v_gift.after_trial and p_device is not null then
    select * into v_trial from public.plus_trials
      where device_fingerprint = public.device_fingerprint(p_device);
    if found and v_trial.starts_at <= v_gift.starts_at and v_trial.ends_at > v_gift.starts_at then
      update public.plus_gifts
        set starts_at = v_trial.ends_at,
            ends_at = v_trial.ends_at + (v_gift.ends_at - v_gift.starts_at),
            after_trial = true
        where email_fingerprint = v_gift.email_fingerprint
        returning * into v_gift;
    end if;
  end if;

  return jsonb_build_object(
    'status', case when v_gift.ends_at > now() then 'active' else 'ended' end,
    'ends_at', v_gift.ends_at,
    'now', now()
  );
end;
$$;
revoke all on function public.claim_plus_gift(text) from public, anon;
grant execute on function public.claim_plus_gift(text) to authenticated;

-- For the team:
--   update public.plus_campaign set trial_days = 14;         length for phones that start from now on
--   update public.plus_campaign set trial_active = false;    no new trials
--   select count(*) from public.plus_trials;                 phones that started one

-- Invite a friend: the friend types the inviter's code, both get free Plus days.
-- Counted only for a new account with a confirmed e-mail on a phone no other account has used;
-- each phone and each e-mail counts once. All tables are closed to the app; the only ways in
-- are plus_account() and redeem_invite(), both for the signed-in user.

alter table public.plus_campaign
  add column invite_active boolean not null default true,
  add column invite_days integer not null default 30 check (invite_days between 1 and 366),
  add column invited_days integer not null default 7 check (invited_days between 0 and 366),
  add column invite_max integer not null default 3 check (invite_max >= 0);

create table public.plus_invite_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique
);

-- Which phones an account was used on (keyed hash only).
create table public.plus_account_devices (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_fingerprint text not null,
  primary key (user_id, device_fingerprint)
);
create index plus_account_devices_device_idx on public.plus_account_devices (device_fingerprint);

-- One row per counted friend. The two fingerprints stay after an account is deleted, so the
-- same friend cannot be counted again.
create table public.plus_invites (
  invited_email_fingerprint text primary key,
  invited_device_fingerprint text not null unique,
  inviter_id uuid references auth.users (id) on delete set null,
  invited_id uuid unique references auth.users (id) on delete set null,
  inviter_rewarded boolean not null,
  created_at timestamptz not null default now()
);
create index plus_invites_inviter_idx on public.plus_invites (inviter_id);

-- Days earned but not started yet. They start the next time the account opens the app, after
-- whatever free time is already running, and wait while the account has a paid plan.
create table public.plus_credits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  days integer not null check (days > 0),
  created_at timestamptz not null default now()
);
create index plus_credits_user_idx on public.plus_credits (user_id);

-- Where the earned days of an account end.
create table public.plus_bonus (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ends_at timestamptz not null
);

alter table public.plus_invite_codes enable row level security;
alter table public.plus_account_devices enable row level security;
alter table public.plus_invites enable row level security;
alter table public.plus_credits enable row level security;
alter table public.plus_bonus enable row level security;
revoke all on public.plus_invite_codes, public.plus_account_devices, public.plus_invites,
  public.plus_credits, public.plus_bonus from anon, authenticated;

-- The same mailbox gives the same fingerprint (name+anything@, and dots in Gmail, are ignored).
create function public.email_fingerprint(p_email text)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select encode(extensions.hmac(
    case when m.mail like '%@gmail.com' then replace(split_part(m.mail, '@', 1), '.', '') || '@gmail.com' else m.mail end,
    c.secret, 'sha256'), 'hex')
  from public.plus_campaign c,
    lateral (select regexp_replace(regexp_replace(lower(trim(p_email)), '\+[^@]*@', '@'), '@googlemail\.com$', '@gmail.com') as mail) m;
$$;
revoke all on function public.email_fingerprint(text) from public, anon, authenticated;

-- A new account: at most 14 days old, confirmed, and not counted as a friend before.
create function public.invite_allowed(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from auth.users u, public.plus_campaign c
    where u.id = p_user and c.invite_active and u.email is not null and u.email_confirmed_at is not null
      and u.created_at >= c.accounts_from and u.created_at > now() - interval '14 days'
      and not exists (select 1 from public.plus_invites i
        where i.invited_id = u.id or i.invited_email_fingerprint = public.email_fingerprint(u.email))
  );
$$;
revoke all on function public.invite_allowed(uuid) from public, anon, authenticated;

-- Everything about free Plus for the signed-in account, asked each time the app opens:
-- takes the "first 100" gift if there is one, starts earned days, returns the invite code.
create function public.plus_account(p_device text default null, p_paid boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_device text := public.device_fingerprint(p_device);
  v_campaign public.plus_campaign%rowtype;
  v_gift_end timestamptz;
  v_bonus_end timestamptz;
  v_trial_end timestamptz;
  v_days integer := 0;
  v_waiting integer := 0;
  v_code text;
  v_raw bytea;
  v_letters constant text := 'BCDFGHJKLMNPQRSTVWXZ23456789';
begin
  if not exists (select 1 from auth.users where id = v_id and email is not null and email_confirmed_at is not null) then
    return jsonb_build_object('status', 'not_eligible', 'now', now());
  end if;
  perform pg_advisory_xact_lock(hashtext('plus_gifts'));
  select * into v_campaign from public.plus_campaign;

  if v_device is not null then
    insert into public.plus_account_devices values (v_id, v_device) on conflict do nothing;
  end if;

  perform public.claim_plus_gift(p_device);
  select ends_at into v_gift_end from public.plus_gifts where user_id = v_id;
  select ends_at into v_bonus_end from public.plus_bonus where user_id = v_id;

  select coalesce(sum(days), 0) into v_waiting from public.plus_credits where user_id = v_id;
  if v_waiting > 0 and not coalesce(p_paid, false) then
    select ends_at into v_trial_end from public.plus_trials where device_fingerprint = v_device;
    v_days := v_waiting;
    v_waiting := 0;
    v_bonus_end := greatest(now(), v_gift_end, v_bonus_end, v_trial_end) + make_interval(days => v_days);
    insert into public.plus_bonus values (v_id, v_bonus_end)
      on conflict (user_id) do update set ends_at = excluded.ends_at;
    delete from public.plus_credits where user_id = v_id;
  end if;

  select code into v_code from public.plus_invite_codes where user_id = v_id;
  while v_code is null loop
    v_raw := extensions.gen_random_bytes(6);
    select string_agg(substr(v_letters, get_byte(v_raw, i) % length(v_letters) + 1, 1), '') into v_code
      from generate_series(0, 5) i;
    insert into public.plus_invite_codes values (v_id, v_code) on conflict (code) do nothing;
    if not found then v_code := null; end if;
  end loop;

  return jsonb_build_object(
    'status', case when greatest(v_gift_end, v_bonus_end) is null then 'none'
                   when greatest(v_gift_end, v_bonus_end) > now() then 'active' else 'ended' end,
    'ends_at', greatest(v_gift_end, v_bonus_end),
    'days_started', v_days,
    'days_waiting', v_waiting,
    'invite', case when v_campaign.invite_active then jsonb_build_object(
      'code', v_code,
      'friends', (select count(*) from public.plus_invites where inviter_id = v_id and inviter_rewarded),
      'max', v_campaign.invite_max,
      'days', v_campaign.invite_days,
      'friend_days', v_campaign.invited_days,
      'can_use_code', public.invite_allowed(v_id)) end,
    'now', now()
  );
end;
$$;
revoke all on function public.plus_account(text, boolean) from public, anon;
grant execute on function public.plus_account(text, boolean) to authenticated;

-- The signed-in user types a friend's code. Returns:
-- ok | bad_code | own_code | not_new | phone_used | off
create function public.redeem_invite(p_code text, p_device text)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_device text := public.device_fingerprint(p_device);
  v_campaign public.plus_campaign%rowtype;
  v_inviter uuid;
  v_reward boolean;
begin
  select * into v_campaign from public.plus_campaign;
  if not v_campaign.invite_active or v_device is null then return 'off'; end if;
  perform pg_advisory_xact_lock(hashtext('plus_gifts'));

  select user_id into v_inviter from public.plus_invite_codes
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_inviter is null then return 'bad_code'; end if;
  if v_inviter = v_id then return 'own_code'; end if;
  if v_id is null or not public.invite_allowed(v_id) then return 'not_new'; end if;
  -- two accounts cannot invite each other
  if exists (select 1 from public.plus_invites where inviter_id = v_id and invited_id = v_inviter) then
    return 'not_new';
  end if;
  -- a phone that another account has used, or that was counted before, is not a new friend
  if exists (select 1 from public.plus_account_devices where device_fingerprint = v_device and user_id <> v_id)
    or exists (select 1 from public.plus_invites where invited_device_fingerprint = v_device) then
    return 'phone_used';
  end if;

  v_reward := (select count(*) from public.plus_invites where inviter_id = v_inviter and inviter_rewarded) < v_campaign.invite_max;
  insert into public.plus_invites (invited_email_fingerprint, invited_device_fingerprint, inviter_id, invited_id, inviter_rewarded)
    select public.email_fingerprint(u.email), v_device, v_inviter, v_id, v_reward from auth.users u where u.id = v_id;
  insert into public.plus_account_devices values (v_id, v_device) on conflict do nothing;
  if v_reward then
    insert into public.plus_credits (user_id, days) values (v_inviter, v_campaign.invite_days);
  end if;
  if v_campaign.invited_days > 0 then
    insert into public.plus_credits (user_id, days) values (v_id, v_campaign.invited_days);
  end if;
  return 'ok';
end;
$$;
revoke all on function public.redeem_invite(text, text) from public, anon;
grant execute on function public.redeem_invite(text, text) to authenticated;

-- For the team:
--   update public.plus_campaign set invite_max = 5;          friends per person
--   update public.plus_campaign set invite_active = false;   switch invites off
--   select count(*) from public.plus_invites;                counted friends

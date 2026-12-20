-- "First 100 people get 1 month of Kaydırak Plus": new accounts with a confirmed e-mail.
-- No card, no Google Play subscription: the gift simply ends. Both tables are closed to the
-- app; the only ways in are claim_plus_gift() (own account) and plus_gift_left() (a number).

create table public.plus_campaign (
  id boolean primary key default true check (id),
  active boolean not null default true,
  max_people integer not null default 100 check (max_people >= 0),
  gift_days integer not null default 30 check (gift_days between 1 and 366),
  -- only accounts created after this can take part
  accounts_from timestamptz not null default now(),
  -- secret key for e-mail fingerprints, never leaves the database
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into public.plus_campaign default values;

-- The fingerprint (keyed hash, not the address) stays after an account is deleted, so the same
-- e-mail cannot take the gift twice. The link to the account itself is removed.
create table public.plus_gifts (
  email_fingerprint text primary key,
  user_id uuid unique references auth.users (id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);

alter table public.plus_campaign enable row level security;
alter table public.plus_gifts enable row level security;
revoke all on public.plus_campaign from anon, authenticated;
revoke all on public.plus_gifts from anon, authenticated;

-- Gives the signed-in user the gift if a place is left, or returns the one they already have.
-- status: active | ended | full | not_eligible
create or replace function public.claim_plus_gift()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user auth.users%rowtype;
  v_campaign public.plus_campaign%rowtype;
  v_gift public.plus_gifts%rowtype;
  v_email text;
  v_print text;
begin
  select * into v_user from auth.users where id = (select auth.uid());
  if not found or v_user.email is null or v_user.email_confirmed_at is null then
    return jsonb_build_object('status', 'not_eligible');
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
      return jsonb_build_object('status', 'not_eligible');
    elsif found then
      -- deleted and re-created account: only what is left of the first gift
      update public.plus_gifts set user_id = v_user.id where email_fingerprint = v_print;
    end if;
  end if;

  if v_gift.email_fingerprint is null then
    if not v_campaign.active or v_user.created_at < v_campaign.accounts_from then
      return jsonb_build_object('status', 'not_eligible');
    end if;
    if (select count(*) from public.plus_gifts) >= v_campaign.max_people then
      return jsonb_build_object('status', 'full');
    end if;
    insert into public.plus_gifts (email_fingerprint, user_id, ends_at)
    values (v_print, v_user.id, now() + make_interval(days => v_campaign.gift_days))
    returning * into v_gift;
  end if;

  return jsonb_build_object(
    'status', case when v_gift.ends_at > now() then 'active' else 'ended' end,
    'ends_at', v_gift.ends_at
  );
end;
$$;

-- How many places are left (0 when the campaign is off).
create or replace function public.plus_gift_left()
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select case when c.active
    then greatest(0, c.max_people - (select count(*) from public.plus_gifts)::integer)
    else 0 end
  from public.plus_campaign c;
$$;

revoke all on function public.claim_plus_gift() from public, anon;
grant execute on function public.claim_plus_gift() to authenticated;
revoke all on function public.plus_gift_left() from public;
grant execute on function public.plus_gift_left() to anon, authenticated;

-- For the team:
--   select count(*) from public.plus_gifts;                  how many were given
--   update public.plus_campaign set active = false;          stop the campaign

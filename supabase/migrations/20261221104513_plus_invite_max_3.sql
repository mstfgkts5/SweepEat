-- An account can earn from at most 3 friends.
alter table public.plus_campaign alter column invite_max set default 3;
update public.plus_campaign set invite_max = 3;

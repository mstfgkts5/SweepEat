-- An account can earn from at most 10 friends.
alter table public.plus_campaign alter column invite_max set default 10;
update public.plus_campaign set invite_max = 10;

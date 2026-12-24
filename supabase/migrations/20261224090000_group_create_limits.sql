-- Group Table: limits on creating tables (security review, December 2026).
-- group_create can be called without an account, so it needs the same flood guard as
-- plus_trial and request_city, and the dish list it stores is capped.
create or replace function public.group_create(p_name text, p_dish_ids text[], p_city text)
 returns json
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_code text;
  v_table uuid;
  v_token uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if p_name is null or char_length(trim(p_name)) = 0 or char_length(trim(p_name)) > 30 then
    raise exception 'bad_name';
  end if;
  -- the app sends a short deck of dish ids; anything else is not ours
  if p_dish_ids is null or cardinality(p_dish_ids) = 0 or cardinality(p_dish_ids) > 50
     or exists (select 1 from unnest(p_dish_ids) d where d is null or char_length(d) > 80) then
    raise exception 'bad_dishes';
  end if;
  -- flood guard: at most 5000 new tables an hour
  if (select count(*) from public.group_tables where created_at > now() - interval '1 hour') >= 5000 then
    raise exception 'busy';
  end if;
  -- tidy up long-expired tables
  delete from public.group_tables where expires_at < now() - interval '1 day';
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.group_tables (code, dish_ids, city) values (v_code, p_dish_ids, left(p_city, 40))
      returning id into v_table;
      exit;
    exception when unique_violation then
      -- code taken, try another
    end;
  end loop;
  insert into public.group_members (table_id, name, is_host) values (v_table, trim(p_name), true)
  returning token into v_token;
  return json_build_object('code', v_code, 'token', v_token);
end;
$function$;

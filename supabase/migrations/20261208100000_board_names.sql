-- Rider names on the class board are two preset words, and nothing else.
-- 1. The first post_class_race(code, name, ...) took any name from anyone with a class code.
--    The game stopped calling it when badges arrived (post_class_activity checks the badge's
--    key), so it goes.
-- 2. Names are checked where they are stored and where they are read: anything that isn't
--    two words from the game's lists becomes plain "Rider".
-- 3. teacher_board: the board with badge numbers, so the teacher's device can show the names
--    from its own student list. Names never come from here.

drop function if exists public.post_class_race(text, text, real, real, int, int, boolean);

-- The same lists as NAME_ADJECTIVES and NAME_NOUNS in src/save/store.ts (a test keeps them in step).
create or replace function public.clean_rider_name(p_name text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when split_part(n, ' ', 1) = any (array['Brave', 'Swift', 'Clever', 'Bright', 'Bold', 'Lucky', 'Mighty', 'Quiet', 'Sunny', 'Starry', 'Fierce', 'Gentle'])
      and split_part(n, ' ', 2) = any (array['Rider', 'Flyer', 'Keeper', 'Racer', 'Scout', 'Glider', 'Seeker', 'Ranger', 'Spark', 'Comet', 'Falcon', 'Ember'])
      and split_part(n, ' ', 3) = ''
    then split_part(n, ' ', 1) || ' ' || split_part(n, ' ', 2)
    else 'Rider'
  end
  from (select btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')) as n) x;
$$;

create or replace function public.clean_rider_name_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_table_name = 'class_races' then
    new.rider := clean_rider_name(new.rider);
  else
    new.name := clean_rider_name(new.name);
  end if;
  return new;
end;
$$;

drop trigger if exists clean_rider_name on public.class_riders;
create trigger clean_rider_name before insert or update of name on public.class_riders
for each row execute function public.clean_rider_name_row();

drop trigger if exists clean_rider_name on public.class_races;
create trigger clean_rider_name before insert or update of rider on public.class_races
for each row execute function public.clean_rider_name_row();

-- Same board as before (20261030170000_audit_fixes.sql); names stored before the check read clean too.
create or replace function public.class_board(p_code text)
returns table (rider text, best_wpm real, best_accuracy real, races int, wins int, touch boolean)
language sql
security definer
set search_path = public
stable
as $$
  select clean_rider_name((array_agg(r.rider order by r.created_at desc))[1]) as rider,
    max(r.wpm) as best_wpm,
    max(r.accuracy) as best_accuracy,
    count(*)::int as races,
    (count(*) filter (where r.place = 1 and r.racers > 1))::int as wins,
    (array_agg(r.touch order by r.wpm desc))[1] as touch
  from class_races r
  where r.class_code = upper(p_code)
  group by coalesce(r.rider_id::text, r.rider)
  order by best_wpm desc
  limit 40;
$$;

create or replace function public.teacher_board(p_code text, p_key text)
returns table (badge int, rider text, best_wpm real, best_accuracy real, races int, wins int, touch boolean)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not teacher_ok(p_code, p_key) then
    raise exception 'Not this class''s teacher.';
  end if;
  return query
  select max(cr.badge)::int,
    clean_rider_name((array_agg(r.rider order by r.created_at desc))[1]),
    max(r.wpm),
    max(r.accuracy),
    count(*)::int,
    (count(*) filter (where r.place = 1 and r.racers > 1))::int,
    (array_agg(r.touch order by r.wpm desc))[1]
  from class_races r left join class_riders cr on cr.id = r.rider_id
  where r.class_code = upper(p_code)
  group by coalesce(r.rider_id::text, r.rider)
  order by 3 desc
  limit 40;
end;
$$;

revoke all on function public.clean_rider_name(text) from public;
revoke all on function public.clean_rider_name_row() from public;
revoke all on function public.teacher_board(text, text) from public;
grant execute on function public.clean_rider_name(text) to anon, authenticated;
grant execute on function public.teacher_board(text, text) to anon, authenticated;

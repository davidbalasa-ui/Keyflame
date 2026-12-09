-- A whole-class goal for the week: "solve 500 problems together". The teacher picks one of
-- four sizes (or turns it off); riders see one shared bar. Whole class only: no per-kid
-- numbers, no ranking, no clock. The count is class_week_counts (Monday, UTC).

alter table public.classes add column if not exists week_goal int check (week_goal is null or week_goal in (100, 250, 500, 1000));

-- Any number becomes one of the four sizes (the next one up); nothing or 0 and below turns it off.
create or replace function public.clamp_week_goal(p_goal int)
returns int
language sql
immutable
set search_path = public
as $$
  select case
    when p_goal is null or p_goal <= 0 then null
    when p_goal <= 100 then 100
    when p_goal <= 250 then 250
    when p_goal <= 500 then 500
    else 1000
  end;
$$;

-- This week's count and the goal, for the teacher.
create or replace function public.teacher_week_goal(p_code text, p_key text)
returns table (solved int, goal int, week date)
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
  select coalesce((select w.solved from class_week_counts w where w.class_code = c.code and w.week = date_trunc('week', now() at time zone 'UTC')::date), 0),
    c.week_goal,
    date_trunc('week', now() at time zone 'UTC')::date
  from classes c where c.code = upper(p_code);
end;
$$;

-- The teacher sets the goal (or turns it off with null). Returns what was stored.
create or replace function public.teacher_set_week_goal(p_code text, p_key text, p_goal int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  g int := clamp_week_goal(p_goal);
begin
  if not teacher_ok(p_code, p_key) then
    raise exception 'Not this class''s teacher.';
  end if;
  update classes set week_goal = g where code = upper(p_code);
  return g;
end;
$$;

-- The same for a rider in the wing (checked by badge and rider key, like class_week_total).
-- No rows when the badge and key don't match.
create or replace function public.class_week_goal(p_code text, p_badge int, p_rider_key text)
returns table (solved int, goal int, week date)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not exists (
    select 1 from class_riders
    where class_code = upper(p_code) and badge = p_badge
      and encode(sha256(convert_to(coalesce(p_rider_key, ''), 'UTF8')), 'hex') = any (key_hashes)
  ) then
    return;
  end if;
  return query
  select coalesce((select w.solved from class_week_counts w where w.class_code = c.code and w.week = date_trunc('week', now() at time zone 'UTC')::date), 0),
    c.week_goal,
    date_trunc('week', now() at time zone 'UTC')::date
  from classes c where c.code = upper(p_code);
end;
$$;

revoke all on function public.clamp_week_goal(int) from public;
revoke all on function public.teacher_week_goal(text, text) from public;
revoke all on function public.teacher_set_week_goal(text, text, int) from public;
revoke all on function public.class_week_goal(text, int, text) from public;
grant execute on function public.clamp_week_goal(int) to anon, authenticated;
grant execute on function public.teacher_week_goal(text, text) to anon, authenticated;
grant execute on function public.teacher_set_week_goal(text, text, int) to anon, authenticated;
grant execute on function public.class_week_goal(text, int, text) to anon, authenticated;

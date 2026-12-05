-- Goals: the teacher (or grown-up) assigns math skills, a Path or spelling words with a target
-- (a SmartScore, or the share of words known) and, if they like, a day it's for. A goal can be for
-- the whole wing, a colour group, or some badge numbers. Kids see only their own goals, never the
-- group or who else has them. No names are stored here: groups are colours, kids are badges.
--
-- Old devices keep working: classes.math_skills / spell_words still hold the whole-wing goals
-- (newest first, cut to 40 and 60), and an old teacher device's teacher_set_assignments becomes
-- one whole-wing "legacy" goal per list.

create table if not exists public.class_groups (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references public.classes (code) on delete cascade on update cascade,
  colour text not null check (colour in ('red', 'blue', 'green', 'gold', 'purple', 'silver')),
  badges int[] not null default '{}' check (cardinality(badges) <= 99),
  unique (class_code, colour)
);
alter table public.class_groups enable row level security;
revoke all on public.class_groups from anon, authenticated;

create table if not exists public.class_goals (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references public.classes (code) on delete cascade on update cascade,
  kind text not null check (kind ~ '^[a-z]{2,12}$'),
  items text[] not null check (cardinality(items) between 1 and 60),
  target smallint not null check (target between 50 and 100),
  due date,
  badges int[] check (badges is null or cardinality(badges) between 1 and 99),
  group_id uuid references public.class_groups (id) on delete cascade,
  legacy boolean not null default false,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists class_goals_active on public.class_goals (class_code) where archived_at is null;
alter table public.class_goals enable row level security;
revoke all on public.class_goals from anon, authenticated;

-- Seconds of practice per skill (a running total from the kid's device, merged with greatest).
alter table public.class_skill_scores add column if not exists secs int not null default 0 check (secs >= 0);

-- Questions the wing answered each week (Monday, UTC), for the class milestone. No per-kid numbers.
create table if not exists public.class_week_counts (
  class_code text not null references public.classes (code) on delete cascade on update cascade,
  week date not null,
  solved int not null default 0 check (solved >= 0),
  primary key (class_code, week)
);
alter table public.class_week_counts enable row level security;
revoke all on public.class_week_counts from anon, authenticated;

-- Goal items are checked by kind: words are plain lowercase letters, everything else is skill ids.
create or replace function public.goal_items_ok(p_kind text, p_items text[])
returns boolean
language sql
immutable
as $$
  select p_kind ~ '^[a-z]{2,12}$'
    and cardinality(coalesce(p_items, '{}')) between 1 and (case when p_kind = 'spell' then 60 else 40 end)
    and cardinality(p_items) = (select count(distinct i) from unnest(p_items) i)
    and not exists (
      select 1 from unnest(p_items) i
      where i is null or i !~ (case when p_kind = 'spell' then '^[a-z]{2,16}$' else '^[a-z0-9-]{2,32}$' end)
    );
$$;

-- Copies the whole-wing goals into the old lists, so devices from before goals still see them.
create or replace function public.class_goals_mirror(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m text[];
  w text[];
begin
  select coalesce(array_agg(item order by ord), '{}') into m from (
    select item, min(ord) as ord from (
      select u.item, row_number() over (order by g.created_at desc, u.n) as ord
      from class_goals g, unnest(g.items) with ordinality as u(item, n)
      where g.class_code = upper(p_code) and g.archived_at is null and g.badges is null and g.group_id is null and g.kind <> 'spell'
    ) x group by item order by min(ord) limit 40
  ) y;
  select coalesce(array_agg(item order by ord), '{}') into w from (
    select item, min(ord) as ord from (
      select u.item, row_number() over (order by g.created_at desc, u.n) as ord
      from class_goals g, unnest(g.items) with ordinality as u(item, n)
      where g.class_code = upper(p_code) and g.archived_at is null and g.badges is null and g.group_id is null and g.kind = 'spell'
    ) x group by item order by min(ord) limit 60
  ) y;
  update classes set math_skills = m, spell_words = w, assigned_at = now() where code = upper(p_code);
end;
$$;

-- The teacher saves a new goal (p_id null) or changes one. Returns the goal's id, or null when refused.
create or replace function public.teacher_save_goal(
  p_code text, p_key text, p_id uuid, p_kind text, p_items text[], p_target int, p_due date, p_badges int[], p_group uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  gid uuid;
begin
  if not public.teacher_ok(p_code, p_key) then
    return null;
  end if;
  if not public.goal_items_ok(p_kind, p_items) or p_target is null or p_target not between 50 and 100 then
    return null;
  end if;
  -- One goal change at a time per class, so the 30-goal cap and the mirror stay right.
  perform 1 from classes where code = upper(p_code) for update;
  -- A day in the past is fine when it is the goal's own day, unchanged (editing an older goal's items).
  if p_due is not null and p_due > current_date + 366 then
    return null;
  end if;
  if p_due is not null and p_due < current_date - 1
     and not exists (select 1 from class_goals where id = p_id and class_code = upper(p_code) and due = p_due) then
    return null;
  end if;
  if p_badges is not null and p_group is not null then
    return null;
  end if;
  if p_badges is not null and (
    cardinality(p_badges) not between 1 and 99
    or exists (select 1 from unnest(p_badges) b where b is null or b not between 1 and 99)
  ) then
    return null;
  end if;
  if p_group is not null and not exists (select 1 from class_groups where id = p_group and class_code = upper(p_code)) then
    return null;
  end if;
  if p_id is null then
    if (select count(*) from class_goals where class_code = upper(p_code) and archived_at is null) >= 30 then
      return null;
    end if;
    insert into class_goals (class_code, kind, items, target, due, badges, group_id)
    values (upper(p_code), p_kind, p_items, p_target, p_due, p_badges, p_group)
    returning id into gid;
  else
    update class_goals
    set kind = p_kind, items = p_items, target = p_target, due = p_due, badges = p_badges, group_id = p_group, legacy = false
    where id = p_id and class_code = upper(p_code) and archived_at is null
    returning id into gid;
    if gid is null then
      return null;
    end if;
  end if;
  perform public.class_goals_mirror(p_code);
  return gid;
end;
$$;

-- The teacher puts a goal away (it stays in the list as done for 60 days).
create or replace function public.teacher_archive_goal(p_code text, p_key text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.teacher_ok(p_code, p_key) then
    return false;
  end if;
  update class_goals set archived_at = now() where id = p_id and class_code = upper(p_code) and archived_at is null;
  if not found then
    return false;
  end if;
  delete from class_goals where class_code = upper(p_code) and archived_at < now() - interval '60 days';
  perform public.class_goals_mirror(p_code);
  return true;
end;
$$;

-- Every goal of the wing for its teacher: active ones, then put-away ones from the last 60 days.
create or replace function public.teacher_goals(p_code text, p_key text)
returns table (id uuid, kind text, items text[], target int, due date, badges int[], group_id uuid, legacy boolean, created_at timestamptz, archived_at timestamptz)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.teacher_ok(p_code, p_key) then
    raise exception 'Not this class''s teacher.';
  end if;
  return query
  select g.id, g.kind, g.items, g.target::int, g.due, g.badges, g.group_id, g.legacy, g.created_at, g.archived_at
  from class_goals g
  where g.class_code = upper(p_code) and (g.archived_at is null or g.archived_at > now() - interval '60 days')
  order by g.archived_at is not null, g.created_at desc
  limit 100;
end;
$$;

-- The teacher sets which badges are in a colour group (an empty list keeps the colour, with no one in it).
create or replace function public.teacher_save_group(p_code text, p_key text, p_colour text, p_badges int[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  gid uuid;
begin
  if not public.teacher_ok(p_code, p_key) then
    return null;
  end if;
  if p_colour not in ('red', 'blue', 'green', 'gold', 'purple', 'silver') or cardinality(coalesce(p_badges, '{}')) > 99
     or exists (select 1 from unnest(coalesce(p_badges, '{}')) b where b is null or b not between 1 and 99) then
    return null;
  end if;
  insert into class_groups (class_code, colour, badges)
  values (upper(p_code), p_colour, coalesce(p_badges, '{}'))
  on conflict (class_code, colour) do update set badges = excluded.badges
  returning id into gid;
  return gid;
end;
$$;

create or replace function public.teacher_groups(p_code text, p_key text)
returns table (id uuid, colour text, badges int[])
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.teacher_ok(p_code, p_key) then
    raise exception 'Not this class''s teacher.';
  end if;
  return query select g.id, g.colour, g.badges from class_groups g where g.class_code = upper(p_code) order by g.colour;
end;
$$;

-- A kid's device asks for its goals: {status, goals: [{id, kind, items, target, due, at}]}.
-- Only goals for the whole wing or for this badge (itself or through its group). Never the group,
-- its colour, or other badges.
create or replace function public.class_goals_for(p_code text, p_badge int, p_rider_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  rid uuid;
begin
  if not exists (select 1 from classes where code = upper(p_code)) then
    return jsonb_build_object('status', 'none');
  end if;
  select id into rid from class_riders
  where class_code = upper(p_code) and badge = p_badge
    and encode(sha256(convert_to(coalesce(p_rider_key, ''), 'UTF8')), 'hex') = any (key_hashes);
  if rid is null then
    return jsonb_build_object('status', 'removed');
  end if;
  return jsonb_build_object('status', 'ok', 'goals', coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'kind', g.kind, 'items', to_jsonb(g.items), 'target', g.target, 'due', g.due, 'at', g.created_at) order by g.created_at desc)
    from class_goals g
    left join class_groups gr on gr.id = g.group_id
    where g.class_code = upper(p_code) and g.archived_at is null
      and (
        (g.badges is null and g.group_id is null)
        or p_badge = any (g.badges)
        or p_badge = any (gr.badges)
      )
  ), '[]'::jsonb));
end;
$$;

-- A kid's device sends up to 20 skill scores at once: 'ok', 'none', 'removed' or 'slow'.
-- Each row is {skill, score, best, answered, secs}. answered and secs are running totals: they only
-- grow, by at most 500 answers and an hour per call, so one device can't make up big numbers.
create or replace function public.post_skill_scores2(p_code text, p_badge int, p_rider_key text, p_rows jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
  r jsonb;
  sk text;
  old_answered int;
  new_answered int;
  added int := 0;
  n int := 0;
begin
  if not exists (select 1 from classes where code = upper(p_code)) then
    return 'none';
  end if;
  select id into rid from class_riders
  where class_code = upper(p_code) and badge = p_badge
    and encode(sha256(convert_to(coalesce(p_rider_key, ''), 'UTF8')), 'hex') = any (key_hashes);
  if rid is null then
    return 'removed';
  end if;
  -- Two steps: Postgres need not stop at the first false part, and jsonb_array_length fails on a non-array.
  if jsonb_typeof(p_rows) is distinct from 'array' then
    return 'ok';
  end if;
  if jsonb_array_length(p_rows) > 20 then
    return 'ok';
  end if;
  -- One write at a time per rider: two calls at once can't both count the same answers toward the week.
  perform 1 from class_riders where id = rid for update;
  if exists (select 1 from class_skill_scores where rider_id = rid and updated_at > now() - interval '2 seconds') then
    return 'slow';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    sk := r ->> 'skill';
    continue when sk is null or sk !~ '^[a-z0-9-]{2,32}$';
    continue when jsonb_typeof(r -> 'score') is distinct from 'number' or jsonb_typeof(r -> 'best') is distinct from 'number'
      or jsonb_typeof(r -> 'answered') is distinct from 'number' or jsonb_typeof(r -> 'secs') is distinct from 'number';
    if (select count(*) from class_skill_scores where rider_id = rid) >= 300
       and not exists (select 1 from class_skill_scores where rider_id = rid and skill = sk) then
      continue;
    end if;
    select answered into old_answered from class_skill_scores where rider_id = rid and skill = sk;
    new_answered := least(coalesce(old_answered, 0) + 500, greatest(coalesce(old_answered, 0), least(100000, greatest(0, (r ->> 'answered')::numeric))::int));
    insert into class_skill_scores (rider_id, skill, score, best, answered, secs, updated_at)
    values (
      rid, sk,
      least(100, greatest(0, (r ->> 'score')::numeric))::int,
      least(100, greatest(0, (r ->> 'best')::numeric))::int,
      new_answered,
      least(3600, greatest(0, (r ->> 'secs')::numeric))::int,
      now()
    )
    on conflict (rider_id, skill) do update
    set score = excluded.score,
        best = greatest(class_skill_scores.best, excluded.best),
        answered = excluded.answered,
        secs = least(class_skill_scores.secs + 3600, greatest(class_skill_scores.secs, least(10000000, greatest(0, (r ->> 'secs')::numeric))::int)),
        updated_at = now();
    added := added + (new_answered - coalesce(old_answered, 0));
    n := n + 1;
  end loop;
  if n > 0 then
    update class_riders set last_seen = greatest(last_seen, now()) where id = rid;
  end if;
  if added > 0 then
    insert into class_week_counts (class_code, week, solved)
    values (upper(p_code), date_trunc('week', now() at time zone 'UTC')::date, added)
    on conflict (class_code, week) do update set solved = class_week_counts.solved + excluded.solved;
  end if;
  return 'ok';
end;
$$;

-- The teacher's scores for some skills (the ones in goals), every rider, no cut-off.
create or replace function public.teacher_scores_for(p_code text, p_key text, p_skills text[])
returns table (rider_id uuid, skill text, score int, best int, answered int, secs int, updated_at timestamptz)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.teacher_ok(p_code, p_key) then
    raise exception 'Not this class''s teacher.';
  end if;
  if cardinality(coalesce(p_skills, '{}')) > 400 then
    raise exception 'Too many skills.';
  end if;
  return query
  select s.rider_id, s.skill, s.score::int, s.best::int, s.answered, s.secs, s.updated_at
  from class_skill_scores s join class_riders r on r.id = s.rider_id
  where r.class_code = upper(p_code) and s.skill = any (p_skills);
end;
$$;

-- An old teacher device saves the two lists: what isn't already in a whole-wing goal becomes one
-- legacy goal each (target 100), replacing the last legacy goals. New-device goals are left alone.
create or replace function public.teacher_set_assignments(p_code text, p_key text, p_math text[], p_words text[])
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  new_math text[];
  new_words text[];
begin
  if not public.teacher_ok(p_code, p_key) then
    return false;
  end if;
  if cardinality(coalesce(p_math, '{}')) > 40 or cardinality(coalesce(p_words, '{}')) > 60 then
    return false;
  end if;
  if exists (select 1 from unnest(coalesce(p_math, '{}')) s where s !~ '^[a-z0-9-]{2,32}$') then
    return false;
  end if;
  if exists (select 1 from unnest(coalesce(p_words, '{}')) w where w !~ '^[a-z]{2,16}$') then
    return false;
  end if;
  perform 1 from classes where code = upper(p_code) for update;
  -- Only the old lists' own goals are replaced. Goals made on a new device (their day, target and
  -- kids) are never touched; items already in one of them stay there and are not copied.
  update class_goals set archived_at = now()
  where class_code = upper(p_code) and archived_at is null and legacy;
  select array_agg(distinct s) into new_math from unnest(coalesce(p_math, '{}')) s
  where not exists (select 1 from class_goals g where g.class_code = upper(p_code) and g.archived_at is null
                    and g.kind <> 'spell' and g.badges is null and g.group_id is null and s = any (g.items));
  select array_agg(distinct x) into new_words from unnest(coalesce(p_words, '{}')) x
  where not exists (select 1 from class_goals g where g.class_code = upper(p_code) and g.archived_at is null
                    and g.kind = 'spell' and g.badges is null and g.group_id is null and x = any (g.items));
  if new_math is not null and (select count(*) from class_goals where class_code = upper(p_code) and archived_at is null) < 30 then
    insert into class_goals (class_code, kind, items, target, legacy) values (upper(p_code), 'math', new_math, 100, true);
  end if;
  if new_words is not null and (select count(*) from class_goals where class_code = upper(p_code) and archived_at is null) < 30 then
    insert into class_goals (class_code, kind, items, target, legacy) values (upper(p_code), 'spell', new_words, 100, true);
  end if;
  perform public.class_goals_mirror(p_code);
  return true;
end;
$$;

-- Wings that already had lists get them as legacy goals.
insert into public.class_goals (class_code, kind, items, target, legacy)
select c.code, 'math', c.math_skills, 100, true from public.classes c
where cardinality(c.math_skills) > 0 and not exists (select 1 from public.class_goals g where g.class_code = c.code);
insert into public.class_goals (class_code, kind, items, target, legacy)
select c.code, 'spell', c.spell_words, 100, true from public.classes c
where cardinality(c.spell_words) > 0 and not exists (select 1 from public.class_goals g where g.class_code = c.code and g.kind = 'spell');

revoke all on function public.goal_items_ok(text, text[]) from public;
revoke all on function public.class_goals_mirror(text) from public;
revoke all on function public.teacher_save_goal(text, text, uuid, text, text[], int, date, int[], uuid) from public;
revoke all on function public.teacher_archive_goal(text, text, uuid) from public;
revoke all on function public.teacher_goals(text, text) from public;
revoke all on function public.teacher_save_group(text, text, text, int[]) from public;
revoke all on function public.teacher_groups(text, text) from public;
revoke all on function public.class_goals_for(text, int, text) from public;
revoke all on function public.post_skill_scores2(text, int, text, jsonb) from public;
revoke all on function public.teacher_scores_for(text, text, text[]) from public;
grant execute on function public.teacher_save_goal(text, text, uuid, text, text[], int, date, int[], uuid) to anon, authenticated;
grant execute on function public.teacher_archive_goal(text, text, uuid) to anon, authenticated;
grant execute on function public.teacher_goals(text, text) to anon, authenticated;
grant execute on function public.teacher_save_group(text, text, text, int[]) to anon, authenticated;
grant execute on function public.teacher_groups(text, text) to anon, authenticated;
grant execute on function public.class_goals_for(text, int, text) to anon, authenticated;
grant execute on function public.post_skill_scores2(text, int, text, jsonb) to anon, authenticated;
grant execute on function public.teacher_scores_for(text, text, text[]) to anon, authenticated;

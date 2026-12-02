-- Math and Spelling in a wing: the teacher assigns math skills and a spelling word list, and
-- sees each kid's SmartScore on the skills they practise.
--
-- Assignments live on the class row. Kids read them with the class code, like the class board.
-- Skill ids and words are checked here as well as on the devices: ids are short slugs, words are
-- plain lowercase letters (the spelling pad has nothing else). No names are stored here.

alter table public.classes add column if not exists math_skills text[] not null default '{}';
alter table public.classes add column if not exists spell_words text[] not null default '{}';
alter table public.classes add column if not exists assigned_at timestamptz;
alter table public.classes drop constraint if exists classes_assignments_check;
alter table public.classes add constraint classes_assignments_check
  check (cardinality(math_skills) <= 40 and cardinality(spell_words) <= 60);

-- The teacher sets what the class works on. Empty lists clear it.
create or replace function public.teacher_set_assignments(p_code text, p_key text, p_math text[], p_words text[])
returns boolean
language plpgsql
security definer
set search_path = public
as $$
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
  update classes
  set math_skills = coalesce(p_math, '{}'), spell_words = coalesce(p_words, '{}'), assigned_at = now()
  where code = upper(p_code);
  return true;
end;
$$;

-- What the class works on, for kids' devices (and the teacher's, to show the current lists).
create or replace function public.class_assignments(p_code text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object('math', to_jsonb(math_skills), 'words', to_jsonb(spell_words), 'at', assigned_at)
  from classes where code = upper(p_code);
$$;

-- Each rider's latest SmartScore per math skill.
create table if not exists public.class_skill_scores (
  rider_id uuid not null references public.class_riders (id) on delete cascade,
  skill text not null check (skill ~ '^[a-z0-9-]{2,32}$'),
  score smallint not null check (score between 0 and 100),
  best smallint not null check (best between 0 and 100),
  answered int not null default 0 check (answered >= 0),
  updated_at timestamptz not null default now(),
  primary key (rider_id, skill)
);
alter table public.class_skill_scores enable row level security;
revoke all on public.class_skill_scores from anon, authenticated;
-- No policies: only the functions below touch this table.

-- A kid's device reports a skill's SmartScore after practice: 'ok', 'none', 'removed' or 'slow'.
create or replace function public.post_skill_score(p_code text, p_badge int, p_rider_key text, p_skill text, p_score int, p_best int, p_answered int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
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
  if p_skill is null or p_skill !~ '^[a-z0-9-]{2,32}$' then
    return 'ok';
  end if;
  if exists (select 1 from class_skill_scores where rider_id = rid and updated_at > now() - interval '2 seconds') then
    return 'slow';
  end if;
  if (select count(*) from class_skill_scores where rider_id = rid) >= 300
     and not exists (select 1 from class_skill_scores where rider_id = rid and skill = p_skill) then
    return 'ok';
  end if;
  insert into class_skill_scores (rider_id, skill, score, best, answered, updated_at)
  values (rid, p_skill, least(100, greatest(0, p_score)), least(100, greatest(0, p_best)), least(100000, greatest(0, coalesce(p_answered, 0))), now())
  on conflict (rider_id, skill) do update
  set score = excluded.score, best = greatest(class_skill_scores.best, excluded.best),
      answered = greatest(class_skill_scores.answered, excluded.answered), updated_at = now();
  update class_riders set last_seen = greatest(last_seen, now()) where id = rid;
  return 'ok';
end;
$$;

-- Every rider's skill scores, for the teacher.
create or replace function public.teacher_skill_scores(p_code text, p_key text)
returns table (rider_id uuid, skill text, score int, best int, answered int, updated_at timestamptz)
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
  select s.rider_id, s.skill, s.score::int, s.best::int, s.answered, s.updated_at
  from class_skill_scores s join class_riders r on r.id = s.rider_id
  where r.class_code = upper(p_code)
  order by s.updated_at desc
  limit 5000;
end;
$$;

revoke all on function public.teacher_set_assignments(text, text, text[], text[]) from public;
revoke all on function public.class_assignments(text) from public;
revoke all on function public.post_skill_score(text, int, text, text, int, int, int) from public;
revoke all on function public.teacher_skill_scores(text, text) from public;
grant execute on function public.teacher_set_assignments(text, text, text[], text[]) to anon, authenticated;
grant execute on function public.class_assignments(text) to anon, authenticated;
grant execute on function public.post_skill_score(text, int, text, text, int, int, int) to anon, authenticated;
grant execute on function public.teacher_skill_scores(text, text) to anon, authenticated;

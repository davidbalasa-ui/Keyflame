-- Sticky spots and "needs a hand", for the teacher's Progress tab.
-- A kid's device works out both and sends only small facts: per skill and kind of question, how
-- many misses in 14 days, whether it cleared, and up to 3 missed questions as seeds (the teacher's
-- device rebuilds them) with the kid's pad answer (digits and . / - only) or a choice number.
-- No text from the kid's device reaches the teacher. Rows older than 30 days are dropped.

create table if not exists public.class_sticky (
  rider_id uuid not null references public.class_riders (id) on delete cascade,
  skill text not null check (skill ~ '^[a-z0-9-]{2,32}$'),
  kind text not null check (kind ~ '^[A-Za-z0-9-]{1,16}$'),
  misses smallint not null check (misses between 0 and 1000),
  cleared boolean not null default false,
  samples jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (rider_id, skill, kind)
);
alter table public.class_sticky enable row level security;
revoke all on public.class_sticky from anon, authenticated;

create table if not exists public.class_help (
  rider_id uuid primary key references public.class_riders (id) on delete cascade,
  skill text not null check (skill ~ '^[a-z0-9-]{2,32}$'),
  why text not null check (why in ('misses', 'drop', 'hints')),
  at timestamptz not null default now()
);
alter table public.class_help enable row level security;
revoke all on public.class_help from anon, authenticated;

-- Samples rebuilt from what the device sent: at most 3, every field checked, anything else dropped.
create or replace function public.clean_samples(p jsonb)
returns jsonb
language sql
immutable
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'seed', (s ->> 'seed')::numeric::bigint,
    'lv', (s ->> 'lv')::int,
    'story', (s ->> 'story')::boolean,
    'gv', (s ->> 'gv')::int,
    'given', s ->> 'given'
  )), '[]'::jsonb)
  from (
    select s from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality as e(s, n)
    where jsonb_typeof(s) = 'object'
      -- Casts only inside CASE: a WHERE clause has no fixed order, so a bad seed must never reach ::numeric.
      and (case when jsonb_typeof(s -> 'seed') = 'number' and (s ->> 'seed') ~ '^[0-9]{1,10}$' then (s ->> 'seed')::numeric <= 4294967295 else false end)
      and jsonb_typeof(s -> 'lv') = 'number' and (s ->> 'lv') in ('0', '1', '2')
      and jsonb_typeof(s -> 'story') = 'boolean'
      and jsonb_typeof(s -> 'gv') = 'number' and (s ->> 'gv') ~ '^[0-9]{1,4}$'
      and jsonb_typeof(s -> 'given') = 'string' and (s ->> 'given') ~ '^([0-9./ -]{0,16}|#[0-9])$'
    order by n
    limit 3
  ) x;
$$;

-- Up to 20 spots {skill, kind, misses, cleared, samples} and maybe a help flag {skill, why}.
-- Returns 'ok', 'none', 'removed' or 'slow'.
create or replace function public.post_skill_flags(p_code text, p_badge int, p_rider_key text, p_spots jsonb, p_help jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
  r jsonb;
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
  if exists (select 1 from class_sticky where rider_id = rid and updated_at > now() - interval '2 seconds')
     or exists (select 1 from class_help where rider_id = rid and at > now() - interval '2 seconds') then
    return 'slow';
  end if;
  if (case when jsonb_typeof(p_spots) = 'array' then jsonb_array_length(p_spots) <= 20 else false end) then
    for r in select * from jsonb_array_elements(p_spots) loop
      continue when jsonb_typeof(r) is distinct from 'object'
        or coalesce(r ->> 'skill', '') !~ '^[a-z0-9-]{2,32}$'
        or coalesce(r ->> 'kind', '') !~ '^[A-Za-z0-9-]{1,16}$'
        or jsonb_typeof(r -> 'misses') is distinct from 'number'
        or jsonb_typeof(r -> 'cleared') is distinct from 'boolean';
      if (select count(*) from class_sticky where rider_id = rid) >= 200
         and not exists (select 1 from class_sticky where rider_id = rid and skill = r ->> 'skill' and kind = r ->> 'kind') then
        continue;
      end if;
      insert into class_sticky (rider_id, skill, kind, misses, cleared, samples, updated_at)
      values (rid, r ->> 'skill', r ->> 'kind', least(1000, greatest(0, (r ->> 'misses')::numeric))::int, (r ->> 'cleared')::boolean, public.clean_samples(r -> 'samples'), now())
      on conflict (rider_id, skill, kind) do update
      set misses = excluded.misses, cleared = excluded.cleared, samples = excluded.samples, updated_at = now();
    end loop;
  end if;
  if jsonb_typeof(p_help) = 'object' and coalesce(p_help ->> 'skill', '') ~ '^[a-z0-9-]{2,32}$' and (p_help ->> 'why') in ('misses', 'drop', 'hints') then
    insert into class_help (rider_id, skill, why, at) values (rid, p_help ->> 'skill', p_help ->> 'why', now())
    on conflict (rider_id) do update set skill = excluded.skill, why = excluded.why, at = now();
  end if;
  -- Spots untouched for 30 days go (at most 200 rows per kid, so this stays cheap).
  delete from class_sticky where rider_id = rid and updated_at < now() - interval '30 days';
  update class_riders set last_seen = greatest(last_seen, now()) where id = rid;
  return 'ok';
end;
$$;

-- The wing's sticky spots (not cleared, last 14 days) and help flags (last 15 minutes), for the teacher.
create or replace function public.teacher_sticky(p_code text, p_key text)
returns table (rider_id uuid, skill text, kind text, misses int, samples jsonb, updated_at timestamptz)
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
  select s.rider_id, s.skill, s.kind, s.misses::int, s.samples, s.updated_at
  from class_sticky s join class_riders r on r.id = s.rider_id
  where r.class_code = upper(p_code) and not s.cleared and s.updated_at > now() - interval '14 days'
  order by s.updated_at desc
  limit 3000;
end;
$$;

create or replace function public.teacher_help(p_code text, p_key text)
returns table (rider_id uuid, skill text, why text, at timestamptz)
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
  select hp.rider_id, hp.skill, hp.why, hp.at
  from class_help hp join class_riders r on r.id = hp.rider_id
  where r.class_code = upper(p_code) and hp.at > now() - interval '15 minutes'
  order by hp.at desc;
end;
$$;

revoke all on function public.clean_samples(jsonb) from public;
revoke all on function public.post_skill_flags(text, int, text, jsonb, jsonb) from public;
revoke all on function public.teacher_sticky(text, text) from public;
revoke all on function public.teacher_help(text, text) from public;
grant execute on function public.post_skill_flags(text, int, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.teacher_sticky(text, text) to anon, authenticated;
grant execute on function public.teacher_help(text, text) to anon, authenticated;

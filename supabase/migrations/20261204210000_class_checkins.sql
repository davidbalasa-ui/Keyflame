-- Check-ins: where each kid landed in four areas of math (ladder steps 0..26) and up to 3 skills
-- to work on next. Only numbers and skill ids from the catalog's id shape; every check-in is kept
-- (at most 24 per kid) so the teacher can see growth. Nothing here moves a SmartScore.

create table if not exists public.class_checkins (
  id bigint generated always as identity primary key,
  rider_id uuid not null references public.class_riders (id) on delete cascade,
  num smallint not null check (num between 0 and 26),
  frac smallint not null check (frac between 0 and 26),
  shape smallint not null check (shape between 0 and 26),
  alg smallint not null check (alg between 0 and 26),
  next text[] not null default '{}' check (cardinality(next) <= 3),
  at timestamptz not null default now()
);
create index if not exists class_checkins_rider on public.class_checkins (rider_id, at desc);
alter table public.class_checkins enable row level security;
revoke all on public.class_checkins from anon, authenticated;

create or replace function public.post_checkin(p_code text, p_badge int, p_rider_key text, p_areas jsonb, p_next text[])
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
  a text;
  steps int[] := '{}';
  nxt text[];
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
  if exists (select 1 from class_checkins where rider_id = rid and at > now() - interval '5 minutes') then
    return 'slow';
  end if;
  if jsonb_typeof(p_areas) is distinct from 'object' then
    return 'bad';
  end if;
  foreach a in array array['num', 'frac', 'shape', 'alg'] loop
    if jsonb_typeof(p_areas -> a) is distinct from 'number' then
      return 'bad';
    end if;
    steps := steps || least(26, greatest(0, round((p_areas ->> a)::numeric)))::int;
  end loop;
  select coalesce(array_agg(x), '{}') into nxt
  from (select distinct x from unnest(coalesce(p_next, '{}')) x where x ~ '^[a-z0-9-]{2,32}$' limit 3) t;
  insert into class_checkins (rider_id, num, frac, shape, alg, next) values (rid, steps[1], steps[2], steps[3], steps[4], nxt);
  delete from class_checkins where rider_id = rid and id not in (select id from class_checkins where rider_id = rid order by at desc limit 24);
  update class_riders set last_seen = greatest(last_seen, now()) where id = rid;
  return 'ok';
end;
$$;

create or replace function public.teacher_checkins(p_code text, p_key text)
returns table (rider_id uuid, num int, frac int, shape int, alg int, next text[], at timestamptz)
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
  select c.rider_id, c.num::int, c.frac::int, c.shape::int, c.alg::int, c.next, c.at
  from class_checkins c join class_riders r on r.id = c.rider_id
  where r.class_code = upper(p_code) and c.at > now() - interval '400 days'
  order by c.at desc
  limit 5000;
end;
$$;

revoke all on function public.post_checkin(text, int, text, jsonb, text[]) from public;
revoke all on function public.teacher_checkins(text, text) from public;
grant execute on function public.post_checkin(text, int, text, jsonb, text[]) to anon, authenticated;
grant execute on function public.teacher_checkins(text, text) to anon, authenticated;

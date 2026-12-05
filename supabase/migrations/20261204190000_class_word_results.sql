-- Spelling results for the teacher: for each kid, the words of the wing's spelling goals, each
-- word's box (2 and up = known: right on two different days) and how often it was missed.
-- A kid's device can only send words that are in one of its own active spelling goals, so no
-- other text reaches the teacher's screen.

create table if not exists public.class_word_results (
  rider_id uuid not null references public.class_riders (id) on delete cascade,
  word text not null check (word ~ '^[a-z]{2,16}$'),
  box smallint not null check (box between 0 and 9),
  misses int not null default 0 check (misses >= 0),
  updated_at timestamptz not null default now(),
  primary key (rider_id, word)
);
alter table public.class_word_results enable row level security;
revoke all on public.class_word_results from anon, authenticated;

-- Up to 30 words at once, each {w, box, miss}: 'ok', 'none', 'removed' or 'slow'.
-- misses is a running total: it only grows, by at most 50 a call.
create or replace function public.post_word_results(p_code text, p_badge int, p_rider_key text, p_rows jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
  r jsonb;
  w text;
  allowed text[];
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
  if jsonb_array_length(p_rows) > 30 then
    return 'ok';
  end if;
  if exists (select 1 from class_word_results where rider_id = rid and updated_at > now() - interval '2 seconds') then
    return 'slow';
  end if;
  -- The words of this kid's active spelling goals: the whole wing's, its group's and its own.
  select coalesce(array_agg(distinct i), '{}') into allowed
  from class_goals g
  left join class_groups gr on gr.id = g.group_id
  cross join lateral unnest(g.items) i
  where g.class_code = upper(p_code) and g.archived_at is null and g.kind = 'spell'
    and ((g.badges is null and g.group_id is null) or p_badge = any (g.badges) or p_badge = any (gr.badges));
  -- One element per word (the last one sent), so repeating a word can't add 50 misses many times over.
  for r in select distinct on (e ->> 'w') e from jsonb_array_elements(p_rows) with ordinality as x(e, n) order by e ->> 'w', n desc loop
    w := r ->> 'w';
    continue when w is null or not (w = any (allowed));
    continue when jsonb_typeof(r -> 'box') is distinct from 'number' or jsonb_typeof(r -> 'miss') is distinct from 'number';
    insert into class_word_results (rider_id, word, box, misses, updated_at)
    values (rid, w, least(9, greatest(0, (r ->> 'box')::numeric))::int, least(50, greatest(0, (r ->> 'miss')::numeric))::int, now())
    on conflict (rider_id, word) do update
    set box = excluded.box,
        misses = least(class_word_results.misses + 50, greatest(class_word_results.misses, least(1000000, greatest(0, (r ->> 'miss')::numeric))::int)),
        updated_at = now();
  end loop;
  update class_riders set last_seen = greatest(last_seen, now()) where id = rid;
  return 'ok';
end;
$$;

-- Every rider's results on the words of the wing's goals (active or put away in the last 60 days).
create or replace function public.teacher_word_results(p_code text, p_key text)
returns table (rider_id uuid, word text, box int, misses int, updated_at timestamptz)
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
  select x.rider_id, x.word, x.box::int, x.misses, x.updated_at
  from class_word_results x join class_riders r on r.id = x.rider_id
  where r.class_code = upper(p_code)
    and x.word in (
      select i from class_goals g cross join lateral unnest(g.items) i
      where g.class_code = upper(p_code) and g.kind = 'spell' and (g.archived_at is null or g.archived_at > now() - interval '60 days')
    )
  limit 20000;
end;
$$;

revoke all on function public.post_word_results(text, int, text, jsonb) from public;
revoke all on function public.teacher_word_results(text, text) from public;
grant execute on function public.post_word_results(text, int, text, jsonb) to anon, authenticated;
grant execute on function public.teacher_word_results(text, text) to anon, authenticated;

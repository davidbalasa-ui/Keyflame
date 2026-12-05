-- "Our class solved N this week": one number for the whole wing, read by any rider in it.
-- No per-kid numbers; the count starts again each Monday (UTC week).

create or replace function public.class_week_total(p_code text, p_badge int, p_rider_key text)
returns int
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
    return null;
  end if;
  return coalesce((select solved from class_week_counts where class_code = upper(p_code) and week = date_trunc('week', now() at time zone 'UTC')::date), 0);
end;
$$;

revoke all on function public.class_week_total(text, int, text) from public;
grant execute on function public.class_week_total(text, int, text) to anon, authenticated;

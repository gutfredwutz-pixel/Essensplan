-- Gelöschtes und Überschriebenes der letzten 60 Tage ansehen und zurückholen (nur eigener Haushalt).
-- docs_history füllt der Trigger docs_keep_old schon; diese zwei Funktionen machen es für die App nutzbar.
create or replace function public.history_list(p_household uuid, p_days int default 30, p_coll text default null)
returns table(hid bigint, coll text, id text, data jsonb, op text, saved_at timestamptz)
language sql security definer set search_path = public as $$
  select h.hid, h.coll, h.id, h.data, h.op, h.saved_at from docs_history h
  where h.household = p_household and public.is_member(p_household)
    and h.saved_at > now() - make_interval(days => least(greatest(p_days, 1), 60))
    and (p_coll is null or h.coll = p_coll)
  order by h.saved_at desc limit 400;
$$;
create or replace function public.history_restore(p_hid bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r docs_history;
begin
  select * into r from docs_history where hid = p_hid;
  if r.hid is null or not public.is_member(r.household) then raise exception 'nicht erlaubt'; end if;
  insert into docs(household, coll, id, data) values (r.household, r.coll, r.id, r.data)
    on conflict (household, coll, id) do update set data = excluded.data;
  return jsonb_build_object('coll', r.coll, 'id', r.id);
end $$;
revoke all on function public.history_list(uuid, int, text) from public, anon;
revoke all on function public.history_restore(bigint) from public, anon;
grant execute on function public.history_list(uuid, int, text) to authenticated;
grant execute on function public.history_restore(bigint) to authenticated;

-- Essensplan: Widget für den iPhone-Home-Bildschirm (über die App "Scriptable")
-- Eine Web-App kann selbst kein Widget anlegen. Das Skript in Scriptable fragt deshalb mit einem
-- eigenen Schlüssel pro Person diese Datenbank-Funktion ab: offene To-dos und Ziele von heute
-- und einen kleinen Stand (Kalorien, Eiweiß, Schlaf), den die App bei jeder Änderung hinterlegt.

-- Nur die Datenbank selbst kommt hier dran (keine Regeln für die App = kein direkter Zugriff)
create table if not exists public.widget_keys (
  key text primary key,
  household uuid not null,
  who text not null,
  snap jsonb,
  created_at timestamptz not null default now(),
  unique (household, who)
);
alter table public.widget_keys enable row level security;
revoke all on public.widget_keys from anon, authenticated;

-- Von der App (Einstellungen > Widget): Schlüssel holen, auf Wunsch neu erzeugen (alter gilt dann nicht mehr)
create or replace function public.widget_key(p_household uuid, p_who text, p_new boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare v_key text;
begin
  if not exists (select 1 from public.members where user_id = auth.uid() and household = p_household) then raise exception 'not_member'; end if;
  if coalesce(trim(p_who), '') = '' then raise exception 'no_person'; end if;
  if p_new then delete from public.widget_keys where household = p_household and who = p_who; end if;
  select key into v_key from public.widget_keys where household = p_household and who = p_who;
  if v_key is null then
    v_key := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into public.widget_keys(key, household, who) values (v_key, p_household, p_who);
  end if;
  return v_key;
end $$;

-- Von der App: aktuellen Stand fürs Widget hinterlegen (Kalorien, Eiweiß, Schlaf, Datum)
create or replace function public.widget_snap(p_household uuid, p_who text, p_snap jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.members where user_id = auth.uid() and household = p_household) then raise exception 'not_member'; end if;
  update public.widget_keys set snap = p_snap where household = p_household and who = p_who;
end $$;

-- Vom Widget (ohne Anmeldung, nur mit Schlüssel): To-dos, Ziele, Stand
create or replace function public.widget_get(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if length(coalesce(p_key, '')) < 32 then return null; end if;
  select * into w from public.widget_keys where key = p_key;
  if w.key is null then return null; end if;
  return jsonb_build_object(
    'who', w.who,
    'snap', w.snap,
    'todos', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'text', t.data->'text', 'date', t.data->'date', 'time', t.data->'time',
        'repeat', t.data->'repeat', 'done', t.data->'done', 'doneDays', t.data->'doneDays', 'created', t.data->'created', 'ord', t.data->'ord', 'cat', t.data->'cat'))
      from public.docs t where t.household = w.household and t.coll = 'todos' and t.data->>'who' = w.who
        and (coalesce(t.data->>'repeat', '') <> '' or coalesce((t.data->>'done')::boolean, false) = false)), '[]'::jsonb),
    'goals', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.data->'title', 'days', g.data->'days', 'created', g.data->'created'))
      from public.docs g where g.household = w.household and g.coll = 'goals' and g.data->>'who' = w.who), '[]'::jsonb));
end $$;

revoke all on function public.widget_key(uuid, text, boolean) from public, anon;
revoke all on function public.widget_snap(uuid, text, jsonb) from public, anon;
revoke all on function public.widget_get(text) from public;
grant execute on function public.widget_key(uuid, text, boolean) to authenticated;
grant execute on function public.widget_snap(uuid, text, jsonb) to authenticated;
grant execute on function public.widget_get(text) to anon, authenticated;

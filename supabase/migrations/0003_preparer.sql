-- « Préparer » sur PC : file de tri, épingles, recommandations, tableaux incomplets, fusion.
-- Peut être relancé sans risque. La dernière ligne affiche les ambiances en double, s'il y en a.

-- Texte sans accents ni majuscules, pour comparer des noms.
create or replace function public.plain(t text) returns text
language sql immutable strict set search_path = '' as $$
  select regexp_replace(normalize(lower(btrim(t)), NFD), '[\u0300-\u036f]', '', 'g');
$$;

-- Lieu + nuance uniques. Si des doublons existent déjà, rien n'est touché :
-- fusionne-les dans l'app, puis relance ce fichier.
do $$
begin
  if not exists (
    select 1 from public.ambiances group by user_id, public.plain(place), public.plain(nuance) having count(*) > 1
  ) then
    create unique index if not exists ambiances_name_idx
      on public.ambiances (user_id, public.plain(place), public.plain(nuance));
  end if;
end;
$$;

-- Dates des tableaux.
alter table public.boards add column if not exists updated_at timestamptz not null default now();
alter table public.boards add column if not exists played_at timestamptz;

create or replace function public.touch_board() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists boards_renamed on public.boards;
create trigger boards_renamed before update on public.boards
  for each row when (old.name is distinct from new.name) execute function public.touch_board();

-- File de tri. `in_run` : fait partie du tri en cours, compté dans « 12 / 48 ».
create table if not exists public.triage_queue (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  track_uri text not null,
  name text not null,
  artist text not null,
  duration_ms integer not null,
  image_url text,
  rank bigint not null,
  state text not null default 'waiting' check (state in ('waiting', 'filed', 'discarded', 'skipped')),
  in_run boolean not null default true,
  skips integer not null default 0 check (skips >= 0),
  handled_at timestamptz,
  primary key (user_id, track_uri)
);

-- Ambiances épinglées : la place donne la touche.
create table if not exists public.pins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot integer not null check (slot between 1 and 9),
  ambiance_id uuid not null references public.ambiances (id) on delete cascade,
  primary key (user_id, slot),
  unique (user_id, ambiance_id)
);
create index if not exists pins_ambiance_idx on public.pins (ambiance_id);

-- Ce qui s'écarte de la liste fournie avec l'app : retirées (hidden) et ajoutées.
create table if not exists public.recommendations (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  spotify_id text not null,
  kind text not null check (kind in ('playlist', 'artist')),
  name text not null,
  owner text,
  place text,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, spotify_id)
);

alter table public.triage_queue enable row level security;
alter table public.pins enable row level security;
alter table public.recommendations enable row level security;
grant select, insert, update, delete on public.triage_queue, public.pins, public.recommendations to authenticated;

drop policy if exists own_rows on public.triage_queue;
create policy own_rows on public.triage_queue for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists own_rows on public.pins;
create policy own_rows on public.pins for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists own_rows on public.recommendations;
create policy own_rows on public.recommendations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Remplacement atomique des épingles.
create or replace function public.save_pins(p_pins jsonb) returns void
language plpgsql as $$
begin
  delete from public.pins where user_id = auth.uid();
  insert into public.pins (slot, ambiance_id)
    select (p->>'slot')::integer, (p->>'ambiance_id')::uuid from jsonb_array_elements(p_pins) as p;
end;
$$;

-- Fusion : un morceau en commun garde sa meilleure note, et reste gardé s'il l'était d'un côté.
-- Sur un tableau qui a déjà l'ambiance gardée, la tuile en double disparaît.
create or replace function public.merge_ambiances(source uuid, target uuid) returns void
language plpgsql as $$
declare
  touched uuid[];
begin
  if source = target then
    return;
  end if;
  if not exists (select 1 from public.ambiances where id = target) then
    raise exception 'Ambiance introuvable';
  end if;

  update public.track_entries t set
      status = case when 'kept' in (t.status, s.status) then 'kept' else 'discarded' end,
      rating = case
        when 'perfect' in (t.rating, s.rating) then 'perfect'
        when 'ok' in (t.rating, s.rating) then 'ok'
      end,
      skip_count = t.skip_count + s.skip_count
    from public.track_entries s
    where t.ambiance_id = target and s.ambiance_id = source and s.track_uri = t.track_uri;
  delete from public.track_entries s
    where s.ambiance_id = source
      and exists (select 1 from public.track_entries t where t.ambiance_id = target and t.track_uri = s.track_uri);
  update public.track_entries set ambiance_id = target where ambiance_id = source;

  select array_agg(distinct board_id) into touched from public.tiles where ambiance_id = source;
  delete from public.tiles s
    where s.ambiance_id = source
      and exists (select 1 from public.tiles t where t.ambiance_id = target and t.board_id = s.board_id);
  update public.tiles set ambiance_id = target where ambiance_id = source;
  -- Le même tableau avait pu contenir deux fois l'ambiance qui disparaît.
  delete from public.tiles a using public.tiles b
    where a.board_id = any (touched) and a.board_id = b.board_id
      and a.ambiance_id = target and b.ambiance_id = target
      and (a.position, a.id) > (b.position, b.id);
  update public.tiles t set position = r.n
    from (
      select id, row_number() over (partition by board_id order by position, id) - 1 as n
      from public.tiles where board_id = any (touched)
    ) r
    where t.id = r.id and t.position <> r.n;
  update public.boards set updated_at = now() where id = any (touched);

  if not exists (select 1 from public.pins where ambiance_id = target) then
    update public.pins set ambiance_id = target where ambiance_id = source;
  end if;
  delete from public.ambiances where id = source;
end;
$$;

-- Un tableau s'enregistre incomplet, sauf s'il est actif : l'écran de jeu en a besoin.
create or replace function public.save_tiles(p_board uuid, p_tiles jsonb) returns void
language plpgsql as $$
declare
  n integer := jsonb_array_length(p_tiles);
  active boolean;
begin
  select is_active into active from public.boards where id = p_board;
  if active is null then
    raise exception 'Tableau introuvable';
  end if;
  if n > 8 or (active and n < 5) then
    raise exception 'Entre 5 et 8 tuiles';
  end if;
  delete from public.tiles where board_id = p_board;
  insert into public.tiles (board_id, position, ambiance_id, label)
    select p_board, (t->>'position')::integer, (t->>'ambiance_id')::uuid, t->>'label'
    from jsonb_array_elements(p_tiles) as t;
  update public.boards set updated_at = now() where id = p_board;
end;
$$;

-- Un seul tableau actif, de 5 à 8 tuiles.
create or replace function public.set_active_board(p_board uuid) returns void
language plpgsql as $$
begin
  if not exists (select 1 from public.boards where id = p_board) then
    raise exception 'Tableau introuvable';
  end if;
  if (select count(*) from public.tiles where board_id = p_board) not between 5 and 8 then
    raise exception 'Entre 5 et 8 tuiles';
  end if;
  update public.boards set is_active = false where is_active and id <> p_board;
  update public.boards set is_active = true where id = p_board;
end;
$$;

-- L'API voit tout de suite les nouvelles tables.
notify pgrst, 'reload schema';

-- Résultat : vide si tout va bien, sinon les ambiances en double à fusionner dans l'app.
select min(place) as lieu, min(nuance) as nuance, count(*) as exemplaires
from public.ambiances
group by user_id, public.plain(place), public.plain(nuance)
having count(*) > 1;

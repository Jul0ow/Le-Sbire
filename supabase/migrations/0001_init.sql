-- Le Sbire : bibliothèque musicale (monoutilisateur, isolation par RLS)

create table public.ambiances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place text not null,
  nuance text not null default '',
  color text not null,
  icon text not null,
  volume_offset integer not null default 0 check (volume_offset between -30 and 30),
  created_at timestamptz not null default now()
);

create table public.track_entries (
  ambiance_id uuid not null references public.ambiances (id) on delete cascade,
  track_uri text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  artist text not null,
  duration_ms integer not null,
  status text not null check (status in ('kept', 'discarded')),
  rating text check (rating in ('perfect', 'ok')),
  skip_count integer not null default 0 check (skip_count >= 0),
  primary key (ambiance_id, track_uri)
);
create index track_entries_track_uri_idx on public.track_entries (track_uri);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index boards_one_active_idx on public.boards (user_id) where is_active;

create table public.tiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  board_id uuid not null references public.boards (id) on delete cascade,
  position integer not null,
  ambiance_id uuid not null references public.ambiances (id) on delete cascade,
  label text
);
create index tiles_board_idx on public.tiles (board_id);
create index tiles_ambiance_idx on public.tiles (ambiance_id);

alter table public.ambiances enable row level security;
alter table public.track_entries enable row level security;
alter table public.boards enable row level security;
alter table public.tiles enable row level security;

-- Les tables ne reçoivent pas de droits par défaut : seul `authenticated` y accède (RLS en plus).
grant select, insert, update, delete on public.ambiances, public.track_entries,
  public.boards, public.tiles to authenticated;

create policy own_rows on public.ambiances for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on public.track_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on public.boards for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on public.tiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Fusion atomique : en cas de conflit sur un morceau, l'entrée de la cible est conservée.
-- security invoker (défaut) : la RLS s'applique.
create function public.merge_ambiances(source uuid, target uuid) returns void
language plpgsql as $$
begin
  if source = target then
    return;
  end if;
  delete from public.track_entries s
    where s.ambiance_id = source
      and exists (
        select 1 from public.track_entries t
        where t.ambiance_id = target and t.track_uri = s.track_uri
      );
  update public.track_entries set ambiance_id = target where ambiance_id = source;
  update public.tiles set ambiance_id = target where ambiance_id = source;
  delete from public.ambiances where id = source;
end;
$$;

-- Incrément atomique du compteur de sauts.
create function public.record_skip(p_ambiance uuid, p_track text) returns void
language sql as $$
  update public.track_entries
    set skip_count = skip_count + 1
    where ambiance_id = p_ambiance and track_uri = p_track;
$$;

-- Un seul tableau actif : désactive les autres puis active celui-ci.
create function public.set_active_board(p_board uuid) returns void
language plpgsql as $$
begin
  if not exists (select 1 from public.boards where id = p_board) then
    raise exception 'Tableau introuvable';
  end if;
  update public.boards set is_active = false where is_active and id <> p_board;
  update public.boards set is_active = true where id = p_board;
end;
$$;

-- Remplacement atomique des tuiles d'un tableau (5 à 8).
create function public.save_tiles(p_board uuid, p_tiles jsonb) returns void
language plpgsql as $$
declare
  n integer := jsonb_array_length(p_tiles);
begin
  if n < 5 or n > 8 then
    raise exception 'Entre 5 et 8 tuiles';
  end if;
  delete from public.tiles where board_id = p_board;
  insert into public.tiles (board_id, position, ambiance_id, label)
    select p_board, (t->>'position')::integer, (t->>'ambiance_id')::uuid, t->>'label'
    from jsonb_array_elements(p_tiles) as t;
end;
$$;

-- Gravure et lettrine d'une ambiance. null : pas encore choisie, l'app propose d'après le lieu.
alter table public.ambiances add column if not exists motif text
  check (motif in ('combat', 'foret', 'grotte', 'mer', 'ville', 'taverne', 'chateau', 'rituel', 'autre'));

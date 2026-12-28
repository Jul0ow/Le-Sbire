import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { catalog, SEARCH_PAGE, withoutRepeats, type CollectionSummary, type SearchKind } from '@/spotify/catalog';

const HOUR = 3_600_000;
/** Une erreur Spotify se montre tout de suite : le client a déjà réessayé quand il fallait. */
const common = { staleTime: HOUR, retry: false } as const;

/** Exécute au plus `max` tâches à la fois. */
export function limiter(max: number) {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async <T>(run: () => Promise<T>): Promise<T> => {
    if (running >= max) await new Promise<void>((r) => waiting.push(r));
    else running++;
    try {
      return await run();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
// Toutes les cartes d'un coup dépasseraient la limite de Spotify.
const gently = limiter(4);

export const playlistKey = (id: string) => ['spotify', 'playlist', id] as const;

/** Nom, pochette et nombre de morceaux des playlists affichées ; null : disparue. */
export const usePlaylists = (ids: string[]) =>
  useQueries({
    queries: ids.map((id) => ({ queryKey: playlistKey(id), queryFn: () => gently(() => catalog.playlist(id)), ...common })),
  });

export const useArtists = (ids: string[]) =>
  useQuery({ queryKey: ['spotify', 'artists', ids], queryFn: () => catalog.artists(ids), enabled: ids.length > 0, ...common });

export const useMyPlaylists = (enabled: boolean) =>
  useQuery({ queryKey: ['spotify', 'mine'], queryFn: () => catalog.myPlaylists(), enabled, ...common });

/** Morceaux d'une playlist, ou d'un artiste album par album. */
export function useCollectionTracks(c: Pick<CollectionSummary, 'kind' | 'id' | 'imageUrl'>) {
  const query = useInfiniteQuery({
    queryKey: ['spotify', 'tracks', c.kind, c.id],
    queryFn: async ({ pageParam }) =>
      c.kind === 'artist' ? catalog.artistTracks(c.id, pageParam) : { tracks: await catalog.playlistTracks(c), next: null },
    initialPageParam: 0,
    getNextPageParam: (last) => last.next,
    ...common,
  });
  const all = query.data?.pages.flatMap((p) => p.tracks) ?? [];
  const seen = new Set<string>();
  const once = all.filter((t) => t.uri.startsWith('spotify:track:') && !seen.has(t.uri) && seen.add(t.uri));
  return { ...query, tracks: c.kind === 'artist' ? withoutRepeats(once) : once };
}

export type SearchType = 'all' | SearchKind;

export const useSearch = (q: string, type: SearchType) =>
  useInfiniteQuery({
    queryKey: ['spotify', 'search', q, type],
    queryFn: ({ pageParam }) =>
      // La suite ne concerne que les morceaux.
      catalog.search(q, type === 'all' ? (pageParam ? ['track'] : ['track', 'artist', 'playlist']) : [type], pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const next = pages.length * SEARCH_PAGE;
      return last.trackTotal > next ? next : null;
    },
    enabled: q.length > 0,
    ...common,
  });

/** La valeur, une fois qu'elle n'a plus bougé depuis `ms`. */
export function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

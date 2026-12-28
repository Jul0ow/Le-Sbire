import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAllEntries, useAmbiances } from '@/data/queries';
import type { Ambiance, QueueItem, TrackEntry } from '@/domain/types';
import { catalog } from '@/spotify/catalog';
import { prefs } from '@/spotify/tokenStore';

import { fullName } from '../shared/names';
import { when } from '../shared/when';
import { skippedOf } from '../triage/queueStore';
import { useQueue } from '../triage/useQueue';

/** Un morceau disparaît rarement : une vérification par demi-journée suffit. */
const FRESH_MS = 12 * 60 * 60 * 1000;
const CACHE_KEY = 'trackStates';

type TrackState = { ok: boolean; image: string | null; at: number };
export type TrackStates = Record<string, TrackState>;

/** Demande à Spotify les morceaux jamais vus ou vus il y a longtemps, et garde le reste. */
export async function checkTracks(uris: string[], now = Date.now()): Promise<TrackStates> {
  let cache: TrackStates = {};
  try {
    cache = JSON.parse((await prefs.get(CACHE_KEY)) ?? '{}') as TrackStates;
  } catch {
    // Cache illisible : on redemande tout.
  }
  const states: TrackStates = {};
  for (const uri of uris) if (cache[uri] && now - cache[uri].at < FRESH_MS) states[uri] = cache[uri];
  const missing = uris.filter((uri) => !states[uri]);
  if (missing.length) {
    const found = await catalog.trackStates(missing);
    found.forEach((s, uri) => {
      states[uri] = { ok: s.available, image: s.imageUrl, at: now };
    });
    await prefs.set(CACHE_KEY, JSON.stringify(states)).catch(() => {});
  }
  return states;
}

/** Morceaux gardés : pochette et disponibilité sur Spotify. */
export function useTrackStates() {
  const entries = useAllEntries().data;
  const uris = [...new Set((entries ?? []).filter((e) => e.status === 'kept').map((e) => e.trackUri))].sort();
  return useQuery({
    queryKey: ['trackStates', uris],
    queryFn: () => checkTracks(uris),
    enabled: uris.length > 0,
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export type Gone = { uri: string; name: string; artist: string; entries: TrackEntry[]; why: string };

const times = (n: number) => `${['', '', 'deux', 'trois', 'quatre'][n] ?? n} fois`;

export const skippedNote = (q: QueueItem) =>
  q.skips > 1 ? `Passé ${times(q.skips)}` : q.handledAt ? `Passé ${when(q.handledAt)}` : 'Passé';

export const zappedNote = (e: TrackEntry, ambiance: Ambiance | undefined) =>
  `Zappé ${e.skipCount > 1 ? times(e.skipCount) : 'une fois'}${ambiance ? ` dans ${fullName(ambiance)}` : ''}`;

/** Les trois groupes d'« À revoir ». */
export function groupReview(items: QueueItem[], entries: TrackEntry[], ambiances: Ambiance[], states: TrackStates = {}) {
  const kept = entries.filter((e) => e.status === 'kept');
  const isGone = (e: TrackEntry) => states[e.trackUri]?.ok === false;
  const byTrack = new Map<string, TrackEntry[]>();
  for (const e of kept.filter(isGone)) byTrack.set(e.trackUri, [...(byTrack.get(e.trackUri) ?? []), e]);
  const nameOf = (id: string) => {
    const a = ambiances.find((x) => x.id === id);
    return a ? fullName(a) : '';
  };
  const gone: Gone[] = [...byTrack].map(([uri, list]) => ({
    uri,
    name: list[0].name,
    artist: list[0].artist,
    entries: list,
    why: `dans ${list.map((e) => nameOf(e.ambianceId)).join(', ')}`,
  }));
  const skipped = skippedOf(items);
  const zapped = kept.filter((e) => e.skipCount > 0 && !isGone(e)).sort((a, b) => b.skipCount - a.skipCount);
  return { skipped, gone, zapped, count: skipped.length + gone.length + zapped.length };
}

export function useReview() {
  const { items } = useQueue();
  const entries = useAllEntries().data;
  const ambiances = useAmbiances().data;
  const states = useTrackStates();
  return { ...groupReview(items, entries ?? [], ambiances ?? [], states.data), states };
}

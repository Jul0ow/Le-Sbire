import type { TrackEntry } from './types';

export function trackWeight(e: TrackEntry): number {
  return (e.rating === 'perfect' ? 3 : 1) / (1 + e.skipCount);
}

export function orderTracks(
  entries: TrackEntry[],
  recentUris: string[],
  rng: () => number,
  max = 50,
): string[] {
  // Efraimidis-Spirakis : clé = u^(1/poids), tri décroissant
  const shuffled = entries
    .filter((e) => e.status === 'kept')
    .map((e) => ({ uri: e.trackUri, key: rng() ** (1 / trackWeight(e)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.uri);

  const recent = new Set(recentUris);
  const fresh = shuffled.filter((u) => !recent.has(u));
  const stale = [...new Set(recentUris)].filter((u) => shuffled.includes(u));
  return [...fresh, ...stale].slice(0, max);
}

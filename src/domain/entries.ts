import type { TrackEntry } from './types';

/** Morceaux gardés par ambiance. */
export function keptCounts(entries: TrackEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of entries) if (e.status === 'kept') counts[e.ambianceId] = (counts[e.ambianceId] ?? 0) + 1;
  return counts;
}

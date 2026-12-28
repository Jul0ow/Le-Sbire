import type { Ambiance, QueueItem, TrackEntry } from '@/domain/types';
import type { TrackSummary } from '@/spotify/catalog';

import { fullName } from '../shared/names';

/** Où en est un morceau chez nous. */
export type Standing = { note: string; /** Peut encore partir au tri. */ free: boolean; /** Part avec « Envoyer tout ». */ bulk: boolean };

const NEW: Standing = { note: '', free: true, bulk: true };

export function standings(entries: TrackEntry[], ambiances: Ambiance[], items: QueueItem[]) {
  const inside = new Map<string, string>();
  for (const e of entries) {
    const a = e.status === 'kept' && !inside.has(e.trackUri) ? ambiances.find((x) => x.id === e.ambianceId) : undefined;
    if (a) inside.set(e.trackUri, fullName(a));
  }
  const queue = new Map(items.map((q) => [q.uri, q.state]));
  return (t: Pick<TrackSummary, 'uri'>): Standing => {
    const state = queue.get(t.uri);
    if (state === 'waiting') return { note: 'au tri', free: false, bulk: false };
    const place = inside.get(t.uri);
    if (place) return { note: `dans ${place}`, free: false, bulk: false };
    if (state === 'skipped') return { note: 'à revoir', free: false, bulk: false };
    // Écarté une fois : il ne repart que si on le demande.
    if (state === 'discarded') return { note: 'écarté', free: true, bulk: false };
    return NEW;
  };
}

/** « 12 morceaux au tri, 4 déjà dans ta bibliothèque » */
export function sentStatus(list: Standing[]): string {
  const n = (test: (s: Standing) => boolean) => list.filter(test).length;
  const waiting = n((s) => s.note === 'au tri');
  const inside = n((s) => s.note.startsWith('dans '));
  const seen = n((s) => s.note === 'écarté' || s.note === 'à revoir');
  return [
    waiting ? `${waiting} ${waiting > 1 ? 'morceaux' : 'morceau'} au tri` : '',
    `${inside} déjà dans ta bibliothèque`,
    seen ? `${seen} déjà ${seen > 1 ? 'écoutés' : 'écouté'}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

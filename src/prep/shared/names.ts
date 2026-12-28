import type { Ambiance } from '@/domain/types';
import { plain } from '@/domain/plain';

/** « Forêt · nuit ». */
export const fullName = (a: Pick<Ambiance, 'place' | 'nuance'>) => [a.place, a.nuance].filter(Boolean).join(' · ');

export const matches = (a: Pick<Ambiance, 'place' | 'nuance'>, q: string) => plain(`${a.place} ${a.nuance}`).includes(plain(q));

const byName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

/** Rangées par lieu puis par nuance ; deux écritures du même lieu vont ensemble. */
export function groupByPlace<T extends Pick<Ambiance, 'place' | 'nuance'>>(list: T[]): { place: string; items: T[] }[] {
  const groups = new Map<string, { place: string; items: T[] }>();
  for (const a of [...list].sort((x, y) => byName(x.place, y.place) || byName(x.nuance, y.nuance))) {
    const key = plain(a.place);
    const g = groups.get(key);
    if (g) g.items.push(a);
    else groups.set(key, { place: a.place, items: [a] });
  }
  return [...groups.values()];
}

export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Adresse d'un morceau, d'une playlist ou d'un artiste sur Spotify. */
export const spotifyUrl = (uri: string) => `https://open.spotify.com/${uri.split(':').slice(1).join('/')}`;

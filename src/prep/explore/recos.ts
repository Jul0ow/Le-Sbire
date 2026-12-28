import { plain } from '@/domain/plain';
import type { Ambiance, RecoEdit } from '@/domain/types';
import { GRAVURES, guessMotif } from '@/grimoire/gravures';

import data from './recos.json';

export type Reco = {
  kind: 'playlist' | 'artist';
  id: string;
  name: string;
  owner: string | null;
  places: string[];
  nuances: string[];
};

const BUILT_IN: Reco[] = [
  ...data.playlists.map((p) => ({ kind: 'playlist' as const, id: p.id, name: p.name, owner: p.owner, places: [p.place], nuances: p.nuances })),
  ...data.artists.map((a) => ({ kind: 'artist' as const, id: a.id, name: a.name, owner: null, places: a.places, nuances: [] })),
];

export const PLACES = Object.values(GRAVURES).map((g) => g.label);

/** Liste fournie, moins ce qui a été retiré, plus ce qui a été ajouté. */
export function recosWith(edits: RecoEdit[]): Reco[] {
  const hidden = (r: Reco) => edits.some((e) => e.hidden && e.kind === r.kind && e.id === r.id);
  const added = edits
    .filter((e) => !e.hidden && !BUILT_IN.some((r) => r.kind === e.kind && r.id === e.id))
    .map((e): Reco => ({ kind: e.kind, id: e.id, name: e.name, owner: e.owner, places: e.place ? [e.place] : [], nuances: [] }));
  return [...added, ...BUILT_IN.filter((r) => !hidden(r))];
}

/** Lieu proposé pour une recommandation ajoutée à la main, d'après son nom. */
export function placeFor(name: string): string | null {
  const motif = guessMotif(name);
  return motif === 'autre' ? null : GRAVURES[motif].label;
}

/** Ambiance visée : « Forêt · calme », avec « vide » si elle existe et n'a encore aucun morceau. */
export function goalOf(reco: Reco, ambiances: Ambiance[], counts: Record<string, number>): { text: string; empty: boolean } {
  if (reco.kind === 'artist' || !reco.nuances.length) return { text: reco.places.slice(0, 3).join(', '), empty: false };
  const mine = reco.nuances.flatMap(
    (n) => ambiances.find((a) => plain(a.place) === plain(reco.places[0]) && plain(a.nuance) === plain(n)) ?? [],
  );
  const target = mine.find((a) => !counts[a.id]) ?? mine[0];
  const empty = !!target && !counts[target.id];
  return { text: `${reco.places[0]} · ${target?.nuance ?? reco.nuances[0]}${empty ? ', vide' : ''}`, empty };
}

/** Pour un lieu, ou pour tous ; les ambiances vides d'abord. */
export function pickRecos(recos: Reco[], place: string | null, ambiances: Ambiance[], counts: Record<string, number>) {
  return recos
    .filter((r) => !place || r.places.some((p) => plain(p) === plain(place)))
    .map((r) => ({ ...r, goal: goalOf(r, ambiances, counts) }))
    .sort((a, b) => Number(b.goal.empty) - Number(a.goal.empty));
}

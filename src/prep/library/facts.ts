import { plain } from '@/domain/plain';
import { MIN_TILES } from '@/data/repo';
import type { Ambiance, Board, Tile, TrackEntry } from '@/domain/types';
import { songs } from '@/grimoire/text';

import { fullName } from '../shared/names';

/** Une autre ambiance porte déjà ce nom, accents et majuscules ignorés. */
export const findTwin = (list: Ambiance[], place: string, nuance: string, exceptId?: string) =>
  list.find((a) => a.id !== exceptId && plain(a.place) === plain(place) && plain(a.nuance) === plain(nuance));

type Boards = { boards: Board[]; tiles: Tile[] };

const boardsWith = ({ boards, tiles }: Boards, ambianceId: string) =>
  boards
    .map((board) => ({ board, tiles: tiles.filter((t) => t.boardId === board.id) }))
    .filter((b) => b.tiles.some((t) => t.ambianceId === ambianceId));

const short = (n: number) => (n < MIN_TILES ? '. Il en faudra une autre pour l’activer' : '');

/** Ce qu'une suppression fait aux tableaux. */
export const deletionLines = (all: Boards, ambianceId: string): string[] =>
  boardsWith(all, ambianceId).map(({ board, tiles }) => {
    const left = tiles.filter((t) => t.ambianceId !== ambianceId).length;
    return `${board.name} : la tuile disparaît, il en reste ${left}${short(left)}`;
  });

/** Ce que donne une fusion, avant de la valider. */
export function mergeLines(all: Boards, entries: TrackEntry[], source: Ambiance, target: Ambiance): string[] {
  const kept = (id: string) => entries.filter((e) => e.ambianceId === id && e.status === 'kept').map((e) => e.trackUri);
  const from = kept(source.id);
  const into = new Set(kept(target.id));
  const common = from.filter((uri) => into.has(uri)).length;
  const touched = boardsWith(all, source.id);
  const doubled = touched.filter((b) => b.tiles.some((t) => t.ambianceId === target.id));
  const moved = touched.length - doubled.length;
  const boards = (n: number) => `${n} ${n > 1 ? 'tableaux' : 'tableau'}`;
  return [
    `${songs(from.length + into.size - common)} au total${common ? `, dont ${common} en commun` : ''}`,
    'La meilleure note est gardée',
    ...(touched.length ? [] : ['Aucun tableau concerné']),
    ...(moved ? [`${boards(moved)} mis à jour`] : []),
    ...doubled.map(({ board, tiles }) => {
      const left = tiles.filter((t) => t.ambianceId !== source.id).length;
      return `${board.name} : la tuile en double est retirée, il en reste ${left}${short(left)}`;
    }),
  ];
}

export function deletionText(count: number) {
  if (!count) return 'Elle ne contient aucun morceau.';
  if (count === 1) return 'Son morceau quitte cette ambiance, avec sa note. Il reste dans tes autres ambiances et sur Spotify.';
  return `Ses ${songs(count)} quittent cette ambiance, avec leurs notes. Ils restent dans tes autres ambiances et sur Spotify.`;
}

export const twinText = (twin: Ambiance, renaming: boolean) =>
  `${fullName(twin)} existe déjà. ${renaming ? 'Tu peux les fusionner depuis le menu.' : 'Choisis une autre nuance.'}`;

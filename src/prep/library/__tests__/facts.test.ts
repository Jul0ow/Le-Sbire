import type { Ambiance, Board, Tile, TrackEntry } from '@/domain/types';

import { deletionLines, findTwin, mergeLines } from '../facts';

const amb = (id: string, place: string, nuance: string) => ({ id, place, nuance }) as Ambiance;
const a = amb('a', 'Forêt', 'calme');
const b = amb('b', 'Forêt', 'nuit');
const board = { id: 't', name: 'Séance 1' } as Board;
const tiles = (ids: string) => [...ids].map((ambianceId, position) => ({ id: ambianceId, boardId: 't', ambianceId, position })) as Tile[];
const kept = (ambianceId: string, trackUri: string) => ({ ambianceId, trackUri, status: 'kept' }) as TrackEntry;

it('reconnaît une jumelle sans accents ni majuscules, sauf elle-même', () => {
  expect(findTwin([a, b], 'foret', 'CALME')).toBe(a);
  expect(findTwin([a, b], 'foret', 'CALME', 'a')).toBeUndefined();
});

it('annonce ce qu’une suppression fait aux tableaux', () => {
  expect(deletionLines({ boards: [board], tiles: tiles('abcde') }, 'a')).toEqual([
    'Séance 1 : la tuile disparaît, il en reste 4. Il en faudra une autre pour l’activer',
  ]);
  expect(deletionLines({ boards: [board], tiles: tiles('bcdef') }, 'a')).toEqual([]);
});

it('compte les morceaux communs et la tuile en double d’une fusion', () => {
  const entries = [kept('a', '1'), kept('a', '2'), kept('b', '2')];
  const lines = mergeLines({ boards: [board], tiles: tiles('abcdef') }, entries, a, b);
  expect(lines[0]).toBe('2 morceaux au total, dont 1 en commun');
  expect(lines).toContain('Séance 1 : la tuile en double est retirée, il en reste 5');
});

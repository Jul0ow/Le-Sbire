import type { Board, Tile } from '@/domain/types';

import { fromServer, hintFor, insertTile, mergedDraft, moveTile, removeTile, sameDraft, toSave, useDrafts, withoutGone, type DraftTile } from '../draft';

const tiles = (ids: string): DraftTile[] => [...ids].map((id) => ({ uid: id, ambianceId: id, label: '' }));
const ids = (list: DraftTile[]) => list.map((t) => t.ambianceId).join('');

it('insère à la place visée, sans doublon ni neuvième tuile', () => {
  expect(ids(insertTile(tiles('abc'), 'x', 1))).toBe('axbc');
  expect(ids(insertTile(tiles('abc'), 'b', 0))).toBe('abc');
  expect(ids(insertTile(tiles('abcdefgh'), 'x', 0))).toBe('abcdefgh');
});

it('déplace et retire', () => {
  expect(ids(moveTile(tiles('abcd'), 0, 2))).toBe('bcad');
  expect(ids(moveTile(tiles('abcd'), 3, 0))).toBe('dabc');
  expect(ids(moveTile(tiles('abcd'), 3, 4))).toBe('abcd');
  expect(ids(removeTile(tiles('abc'), 1))).toBe('ac');
});

it('enregistre des positions qui se suivent, et un libellé vide comme absent', () => {
  const list = tiles('ab');
  list[1].label = ' Pont ';
  expect(toSave(list)).toEqual([
    { position: 0, ambianceId: 'a', label: null },
    { position: 1, ambianceId: 'b', label: 'Pont' },
  ]);
});

it('relit le tableau du serveur dans l’ordre ; seul le contenu compte pour voir un changement', () => {
  const board = { id: 'b1', name: 'Séance' } as Board;
  const server = [
    { id: 't2', boardId: 'b1', position: 1, ambianceId: 'b', label: null },
    { id: 't1', boardId: 'b1', position: 0, ambianceId: 'a', label: null },
    { id: 't3', boardId: 'autre', position: 0, ambianceId: 'z', label: null },
  ] as Tile[];
  const draft = fromServer(board, server);
  expect(ids(draft.tiles)).toBe('ab');
  expect(sameDraft(draft, { name: 'Séance', tiles: tiles('ab') })).toBe(true);
  expect(sameDraft(draft, { name: 'Séance', tiles: tiles('ba') })).toBe(false);
});

it('dit ce qui manque', () => {
  expect(hintFor(3, false)).toBe('Il manque 2 ambiances pour activer');
  expect(hintFor(4, true)).toBe('Il manque 1 ambiance pour enregistrer : ce tableau sert à la séance');
  expect(hintFor(8, false)).toBe('Tableau plein');
});

it('suit une fusion et une suppression faites dans la bibliothèque', () => {
  const draft = { name: 'S', tiles: tiles('abc') };
  expect(ids(mergedDraft(draft, 'b', 'x').tiles)).toBe('axc');
  expect(ids(mergedDraft(draft, 'b', 'c').tiles)).toBe('ac');
  expect(ids(withoutGone(draft, [{ id: 'a' }, { id: 'c' }]).tiles)).toBe('ac');
});

it('un renommage fait dans la liste passe dans le brouillon, sans en créer', () => {
  const { set, rename } = useDrafts.getState();
  set('b1', { name: 'Avant', tiles: tiles('ab') });
  rename('b1', 'Après');
  rename('b2', 'Autre');
  expect(useDrafts.getState().drafts).toEqual({ b1: { name: 'Après', tiles: tiles('ab') } });
  set('b1', null);
});

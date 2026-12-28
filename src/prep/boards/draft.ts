import { create } from 'zustand';

import { MAX_TILES, MIN_TILES, type NewTile } from '@/data/repo';
import type { Board, Tile } from '@/domain/types';

/** Au-delà, le libellé ne tient plus sur une demi-tuile. */
export const MAX_LABEL = 14;

export type DraftTile = { uid: string; ambianceId: string; label: string };
export type Draft = { name: string; tiles: DraftTile[] };

let lastUid = 0;

export const isFull = (tiles: DraftTile[]) => tiles.length >= MAX_TILES;
export const contains = (tiles: DraftTile[], ambianceId: string) => tiles.some((t) => t.ambianceId === ambianceId);

export function insertTile(tiles: DraftTile[], ambianceId: string, at: number): DraftTile[] {
  if (isFull(tiles) || contains(tiles, ambianceId)) return tiles;
  return [...tiles.slice(0, at), { uid: `n${++lastUid}`, ambianceId, label: '' }, ...tiles.slice(at)];
}

export function moveTile(tiles: DraftTile[], from: number, to: number): DraftTile[] {
  if (to < 0 || to >= tiles.length || from === to) return tiles;
  const next = tiles.filter((_, i) => i !== from);
  next.splice(to, 0, tiles[from]);
  return next;
}

export const removeTile = (tiles: DraftTile[], at: number) => tiles.filter((_, i) => i !== at);

export const toSave = (tiles: DraftTile[]): NewTile[] =>
  tiles.map((t, position) => ({ position, ambianceId: t.ambianceId, label: t.label.trim() || null }));

export const fromServer = (board: Board, tiles: Tile[]): Draft => ({
  name: board.name,
  tiles: tiles
    .filter((t) => t.boardId === board.id)
    .sort((a, b) => a.position - b.position)
    .map((t) => ({ uid: t.id, ambianceId: t.ambianceId, label: t.label ?? '' })),
});

const content = (d: Draft) => JSON.stringify([d.name, toSave(d.tiles)]);
export const sameDraft = (a: Draft, b: Draft) => content(a) === content(b);

export function hintFor(count: number, active: boolean): string {
  const missing = MIN_TILES - count;
  if (missing <= 0) return count >= MAX_TILES ? 'Tableau plein' : 'Entre 5 et 8 ambiances';
  const text = `Il manque ${missing} ${missing > 1 ? 'ambiances' : 'ambiance'}`;
  return active ? `${text} pour enregistrer : ce tableau sert à la séance` : `${text} pour activer`;
}

/** Brouillons gardés tant que l'onglet est ouvert : changer de page ne perd rien. */
export const useDrafts = create<{ drafts: Record<string, Draft>; set: (id: string, draft: Draft | null) => void }>((set) => ({
  drafts: {},
  set: (id, draft) =>
    set((s) => {
      const drafts = { ...s.drafts };
      if (draft) drafts[id] = draft;
      else delete drafts[id];
      return { drafts };
    }),
}));

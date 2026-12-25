import type { Ambiance, Board, Tile, TrackEntry } from '../domain/types';
import { TILES_ERROR, type LibraryRepo } from './repo';

export function createMemoryRepo(): LibraryRepo {
  let seq = 0;
  const newId = () => `mem-${++seq}`;
  let ambiances: Ambiance[] = [];
  let entries: TrackEntry[] = [];
  let boards: Board[] = [];
  let tiles: Tile[] = [];

  const find = (ambianceId: string, trackUri: string) =>
    entries.find((e) => e.ambianceId === ambianceId && e.trackUri === trackUri);

  return {
    async listAmbiances() {
      return ambiances.map((a) => ({ ...a }));
    },
    async saveAmbiance(a) {
      const existing = a.id ? ambiances.find((x) => x.id === a.id) : undefined;
      if (existing) {
        Object.assign(existing, a);
        return { ...existing };
      }
      const created: Ambiance = { ...a, id: a.id ?? newId() };
      ambiances.push(created);
      return { ...created };
    },
    async patchAmbiance({ id, ...patch }) {
      ambiances = ambiances.map((a) => (a.id === id ? { ...a, ...patch } : a));
    },
    async deleteAmbiance(id) {
      ambiances = ambiances.filter((a) => a.id !== id);
      entries = entries.filter((e) => e.ambianceId !== id);
      tiles = tiles.filter((t) => t.ambianceId !== id);
    },
    async mergeAmbiances(sourceId, targetId) {
      const targetUris = new Set(
        entries.filter((e) => e.ambianceId === targetId).map((e) => e.trackUri),
      );
      entries = entries
        .filter((e) => !(e.ambianceId === sourceId && targetUris.has(e.trackUri)))
        .map((e) => (e.ambianceId === sourceId ? { ...e, ambianceId: targetId } : e));
      tiles = tiles.map((t) => (t.ambianceId === sourceId ? { ...t, ambianceId: targetId } : t));
      ambiances = ambiances.filter((a) => a.id !== sourceId);
    },
    async listEntries(ambianceId) {
      return entries.filter((e) => e.ambianceId === ambianceId).map((e) => ({ ...e }));
    },
    async entriesForTrack(trackUri) {
      return entries.filter((e) => e.trackUri === trackUri).map((e) => ({ ...e }));
    },
    async upsertEntry(e) {
      const existing = find(e.ambianceId, e.trackUri);
      if (existing) {
        const { skipCount, ...rest } = e;
        Object.assign(existing, rest);
        if (skipCount !== undefined) existing.skipCount = skipCount;
      } else {
        entries.push({ ...e, skipCount: e.skipCount ?? 0 });
      }
    },
    async removeEntry(ambianceId, trackUri) {
      entries = entries.filter((e) => !(e.ambianceId === ambianceId && e.trackUri === trackUri));
    },
    async recordSkip(ambianceId, trackUri) {
      const e = find(ambianceId, trackUri);
      if (e) e.skipCount += 1;
    },
    async listToReview() {
      return entries
        .filter((e) => e.status === 'kept' && e.skipCount >= 1)
        .sort((a, b) => b.skipCount - a.skipCount)
        .map((e) => ({ ...e }));
    },
    async resetSkips(ambianceId, trackUri) {
      const e = find(ambianceId, trackUri);
      if (e) e.skipCount = 0;
    },
    async listBoards() {
      return boards.map((b) => ({ ...b }));
    },
    async saveBoard(b) {
      const existing = b.id ? boards.find((x) => x.id === b.id) : undefined;
      if (existing) {
        existing.name = b.name;
        return { ...existing };
      }
      const created: Board = { id: b.id ?? newId(), name: b.name, isActive: false };
      boards.push(created);
      return { ...created };
    },
    async deleteBoard(id) {
      boards = boards.filter((b) => b.id !== id);
      tiles = tiles.filter((t) => t.boardId !== id);
    },
    async setActiveBoard(id) {
      if (!boards.some((b) => b.id === id)) throw new Error('Tableau introuvable');
      boards.forEach((b) => {
        b.isActive = b.id === id;
      });
    },
    async getActiveBoard() {
      const board = boards.find((b) => b.isActive);
      if (!board) return null;
      return {
        board: { ...board },
        tiles: tiles
          .filter((t) => t.boardId === board.id)
          .sort((a, b) => a.position - b.position)
          .map((t) => ({ ...t })),
      };
    },
    async listTiles(boardId) {
      return tiles
        .filter((t) => t.boardId === boardId)
        .sort((a, b) => a.position - b.position)
        .map((t) => ({ ...t }));
    },
    async saveTiles(boardId, next) {
      if (next.length < 5 || next.length > 8) throw new Error(TILES_ERROR);
      tiles = tiles.filter((t) => t.boardId !== boardId);
      next.forEach((t) => tiles.push({ ...t, id: newId(), boardId }));
    },
  };
}

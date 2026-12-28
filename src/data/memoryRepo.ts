import { plain } from '../domain/plain';
import type { Ambiance, Board, Pin, QueueItem, Rating, RecoEdit, Tile, TrackEntry } from '../domain/types';
import { checkTiles, MIN_TILES, TILES_ERROR, TwinError, type LibraryRepo } from './repo';

const bestRating = (a: Rating, b: Rating): Rating =>
  a === 'perfect' || b === 'perfect' ? 'perfect' : a === 'ok' || b === 'ok' ? 'ok' : null;

export function createMemoryRepo(): LibraryRepo {
  let seq = 0;
  const newId = () => `mem-${++seq}`;
  let ambiances: Ambiance[] = [];
  let entries: TrackEntry[] = [];
  let boards: Board[] = [];
  let tiles: Tile[] = [];
  let queue: QueueItem[] = [];
  let pins: Pin[] = [];
  let recos: RecoEdit[] = [];

  const now = () => new Date().toISOString();
  const touch = (boardId: string) => {
    const b = boards.find((x) => x.id === boardId);
    if (b) b.updatedAt = now();
  };
  const refuseTwin = (a: { id?: string; place: string; nuance: string }) => {
    const twin = ambiances.some(
      (x) => x.id !== a.id && plain(x.place) === plain(a.place) && plain(x.nuance) === plain(a.nuance),
    );
    if (twin) throw new TwinError();
  };
  const find = (ambianceId: string, trackUri: string) =>
    entries.find((e) => e.ambianceId === ambianceId && e.trackUri === trackUri);

  return {
    async listAmbiances() {
      return ambiances.map((a) => ({ ...a }));
    },
    async saveAmbiance(a) {
      refuseTwin(a);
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
      const current = ambiances.find((a) => a.id === id);
      if (current) refuseTwin({ ...current, ...patch });
      ambiances = ambiances.map((a) => (a.id === id ? { ...a, ...patch } : a));
    },
    async deleteAmbiance(id) {
      ambiances = ambiances.filter((a) => a.id !== id);
      entries = entries.filter((e) => e.ambianceId !== id);
      tiles = tiles.filter((t) => t.ambianceId !== id);
      pins = pins.filter((p) => p.ambianceId !== id);
    },
    async mergeAmbiances(sourceId, targetId) {
      if (sourceId === targetId) return;
      for (const e of entries.filter((x) => x.ambianceId === sourceId)) {
        const twin = find(targetId, e.trackUri);
        if (!twin) {
          e.ambianceId = targetId;
          continue;
        }
        if (e.status === 'kept') twin.status = 'kept';
        twin.rating = bestRating(twin.rating, e.rating);
        twin.skipCount += e.skipCount;
      }
      entries = entries.filter((e) => e.ambianceId !== sourceId);
      const touched = new Set(tiles.filter((t) => t.ambianceId === sourceId).map((t) => t.boardId));
      touched.forEach((boardId) => {
        const mine = tiles.filter((t) => t.boardId === boardId).sort((a, b) => a.position - b.position);
        // La tuile de l'ambiance gardée l'emporte ; sinon, la première tuile versée.
        const keeper = mine.find((t) => t.ambianceId === targetId) ?? mine.find((t) => t.ambianceId === sourceId);
        const left = mine
          .filter((t) => t === keeper || (t.ambianceId !== sourceId && t.ambianceId !== targetId))
          .map((t, position) => ({ ...t, position, ambianceId: t === keeper ? targetId : t.ambianceId }));
        tiles = [...tiles.filter((t) => t.boardId !== boardId), ...left];
        touch(boardId);
      });
      pins = pins.some((p) => p.ambianceId === targetId)
        ? pins.filter((p) => p.ambianceId !== sourceId)
        : pins.map((p) => (p.ambianceId === sourceId ? { ...p, ambianceId: targetId } : p));
      ambiances = ambiances.filter((a) => a.id !== sourceId);
    },
    async listEntries(ambianceId) {
      return entries.filter((e) => e.ambianceId === ambianceId).map((e) => ({ ...e }));
    },
    async listAllEntries() {
      return entries.map((e) => ({ ...e }));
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
    async listBoards() {
      return boards.map((b) => ({ ...b }));
    },
    async saveBoard(b) {
      const existing = b.id ? boards.find((x) => x.id === b.id) : undefined;
      if (existing) {
        if (existing.name !== b.name) existing.updatedAt = now();
        existing.name = b.name;
        return { ...existing };
      }
      const created: Board = { id: b.id ?? newId(), name: b.name, isActive: false, createdAt: now(), updatedAt: now(), playedAt: null };
      boards.push(created);
      return { ...created };
    },
    async deleteBoard(id) {
      boards = boards.filter((b) => b.id !== id);
      tiles = tiles.filter((t) => t.boardId !== id);
    },
    async setActiveBoard(id) {
      if (!boards.some((b) => b.id === id)) throw new Error('Tableau introuvable');
      if (tiles.filter((t) => t.boardId === id).length < MIN_TILES) throw new Error(TILES_ERROR);
      boards.forEach((b) => {
        b.isActive = b.id === id;
      });
    },
    async markPlayed(id) {
      const b = boards.find((x) => x.id === id);
      if (b) b.playedAt = now();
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
    async listAllTiles() {
      return [...tiles].sort((a, b) => a.position - b.position).map((t) => ({ ...t }));
    },
    async saveTiles(boardId, next) {
      checkTiles(next.length, !!boards.find((b) => b.id === boardId)?.isActive);
      tiles = tiles.filter((t) => t.boardId !== boardId);
      next.forEach((t) => tiles.push({ ...t, id: newId(), boardId }));
      touch(boardId);
    },
    async listQueue() {
      return [...queue].sort((a, b) => a.rank - b.rank).map((q) => ({ ...q }));
    },
    async saveQueue(items) {
      const next = new Map(queue.map((q) => [q.uri, q]));
      items.forEach((i) => next.set(i.uri, { ...i }));
      queue = [...next.values()];
    },
    async removeFromQueue(uris) {
      queue = queue.filter((q) => !uris.includes(q.uri));
    },
    async listPins() {
      return [...pins].sort((a, b) => a.slot - b.slot).map((p) => ({ ...p }));
    },
    async savePins(next) {
      pins = next.map((p) => ({ ...p }));
    },
    async listRecoEdits() {
      return recos.map((r) => ({ ...r }));
    },
    async saveRecoEdit(r) {
      recos = [...recos.filter((x) => x.id !== r.id || x.kind !== r.kind), { ...r }];
    },
  };
}

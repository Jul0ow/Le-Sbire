import type { QueueItem } from '../../domain/types';
import { TILES_ERROR, TwinError, type LibraryRepo } from '../repo';

const amb = (place: string, nuance = 'calme') => ({
  place,
  nuance,
  color: '#336699',
  icon: 'tree',
  volumeOffset: 0,
});

const entry = (ambianceId: string, trackUri: string, extra: object = {}) => ({
  ambianceId,
  trackUri,
  name: trackUri,
  artist: 'Artiste',
  durationMs: 1000,
  status: 'kept' as const,
  rating: null,
  ...extra,
});

export function repoContract(name: string, makeRepo: () => Promise<LibraryRepo> | LibraryRepo) {
  describe(`LibraryRepo contract: ${name}`, () => {
    let repo: LibraryRepo;
    beforeEach(async () => {
      repo = await makeRepo();
    });

    const tiles = (...ids: string[]) => ids.map((ambianceId, position) => ({ position, ambianceId, label: null }));

    /** `n` ambiances distinctes. */
    const several = async (n: number) => {
      const ids: string[] = [];
      for (let i = 0; i < n; i++) ids.push((await repo.saveAmbiance(amb('Lieu', `nuance ${i}`))).id);
      return ids;
    };

    it('upsert then list', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { rating: 'perfect' }));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { rating: 'ok', name: 'Nouveau' }));
      const list = await repo.listEntries(a.id);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ name: 'Nouveau', rating: 'ok', skipCount: 0 });
      expect((await repo.listAmbiances()).map((x) => x.id)).toContain(a.id);
    });

    it('patchAmbiance ne change que les champs donnés', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.patchAmbiance({ id: a.id, volumeOffset: 5 });
      await repo.patchAmbiance({ id: a.id, motif: 'foret' });
      const saved = (await repo.listAmbiances()).find((x) => x.id === a.id);
      expect(saved).toMatchObject({ place: 'Forêt', nuance: 'calme', volumeOffset: 5, motif: 'foret' });
    });

    it('recordSkip increments', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1'));
      await repo.recordSkip(a.id, 'spotify:track:1');
      await repo.recordSkip(a.id, 'spotify:track:1');
      expect((await repo.listEntries(a.id))[0].skipCount).toBe(2);
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { name: 'Autre' }));
      expect((await repo.listEntries(a.id))[0].skipCount).toBe(2);
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { skipCount: 0 }));
      expect((await repo.listEntries(a.id))[0].skipCount).toBe(0);
    });

    it('fusion : meilleure note, gardé l’emporte, sauts additionnés', async () => {
      const src = await repo.saveAmbiance(amb('Taverne', 'bruyante'));
      const dst = await repo.saveAmbiance(amb('Taverne', 'calme'));
      await repo.upsertEntry(entry(src.id, 'spotify:track:both', { name: 'Source', rating: 'perfect', skipCount: 1 }));
      await repo.upsertEntry(entry(dst.id, 'spotify:track:both', { name: 'Cible', rating: 'ok', skipCount: 2 }));
      await repo.upsertEntry(entry(src.id, 'spotify:track:out', { rating: null }));
      await repo.upsertEntry(entry(dst.id, 'spotify:track:out', { rating: 'ok', status: 'discarded' }));
      await repo.upsertEntry(entry(src.id, 'spotify:track:only', { name: 'Seul' }));
      await repo.mergeAmbiances(src.id, dst.id);
      const list = await repo.listEntries(dst.id);
      const get = (uri: string) => list.find((e) => e.trackUri === `spotify:track:${uri}`);
      expect(list).toHaveLength(3);
      expect(get('both')).toMatchObject({ name: 'Cible', rating: 'perfect', skipCount: 3 });
      expect(get('out')).toMatchObject({ status: 'kept', rating: 'ok' });
      expect(get('only')?.name).toBe('Seul');
      expect((await repo.listAmbiances()).map((a) => a.id)).not.toContain(src.id);
    });

    it('fusion : la tuile passe à l’ambiance gardée, ou disparaît si elle fait double', async () => {
      const [src, dst, c] = await several(3);
      const moved = await repo.saveBoard({ name: 'Déplacée' });
      const twin = await repo.saveBoard({ name: 'Double' });
      await repo.saveTiles(moved.id, tiles(c, src));
      await repo.saveTiles(twin.id, tiles(src, c, dst));
      await repo.savePins([{ slot: 4, ambianceId: src }]);
      await repo.mergeAmbiances(src, dst);
      const order = async (id: string) => (await repo.listTiles(id)).map((t) => [t.position, t.ambianceId]);
      expect(await order(moved.id)).toEqual([[0, c], [1, dst]]);
      expect(await order(twin.id)).toEqual([[0, c], [1, dst]]);
      expect(await repo.listPins()).toEqual([{ slot: 4, ambianceId: dst }]);
    });

    it('refuse deux ambiances au même nom, accents et majuscules ignorés', async () => {
      const a = await repo.saveAmbiance(amb('Forêt', 'Nuit'));
      const b = await repo.saveAmbiance(amb('Forêt', 'aube'));
      await expect(repo.saveAmbiance(amb('foret ', 'nuit'))).rejects.toBeInstanceOf(TwinError);
      await expect(repo.patchAmbiance({ id: b.id, nuance: 'NUIT' })).rejects.toBeInstanceOf(TwinError);
      await repo.patchAmbiance({ id: a.id, place: 'Foret' });
      expect((await repo.listAmbiances()).find((x) => x.id === a.id)?.place).toBe('Foret');
    });

    it('un seul tableau actif, et seulement complet', async () => {
      const ids = await several(6);
      const b1 = await repo.saveBoard({ name: 'Un' });
      const b2 = await repo.saveBoard({ name: 'Deux' });
      expect(await repo.getActiveBoard()).toBeNull();
      await repo.saveTiles(b1.id, tiles(...ids.slice(0, 5)));
      await repo.saveTiles(b2.id, tiles(...ids.slice(0, 4)));
      await repo.setActiveBoard(b1.id);
      await expect(repo.setActiveBoard(b2.id)).rejects.toThrow(TILES_ERROR);
      expect((await repo.getActiveBoard())?.board.id).toBe(b1.id);
      await repo.saveTiles(b2.id, tiles(...ids));
      await repo.setActiveBoard(b2.id);
      const boards = await repo.listBoards();
      expect(boards.filter((b) => b.isActive).map((b) => b.id)).toEqual([b2.id]);
      expect((await repo.getActiveBoard())?.tiles.map((t) => t.ambianceId)).toEqual(ids);
    });

    it('un tableau s’enregistre incomplet, sauf s’il est actif', async () => {
      const ids = await several(9);
      const b = await repo.saveBoard({ name: 'B' });
      await repo.saveTiles(b.id, []);
      await repo.saveTiles(b.id, tiles(...ids.slice(0, 2)));
      expect(await repo.listTiles(b.id)).toHaveLength(2);
      await expect(repo.saveTiles(b.id, tiles(...ids))).rejects.toThrow(TILES_ERROR);
      await repo.saveTiles(b.id, tiles(...ids.slice(0, 5)));
      await repo.setActiveBoard(b.id);
      await expect(repo.saveTiles(b.id, tiles(...ids.slice(0, 4)))).rejects.toThrow(TILES_ERROR);
      expect(await repo.listAllTiles()).toHaveLength(5);
    });

    it('dates d’un tableau : modifié au renommage et aux tuiles, joué à part', async () => {
      const b = await repo.saveBoard({ name: 'B' });
      expect(b.playedAt ?? null).toBeNull();
      const get = async () => (await repo.listBoards()).find((x) => x.id === b.id)!;
      const at = (s?: string | null) => new Date(s ?? 0).getTime();
      await new Promise((r) => setTimeout(r, 15));
      await repo.markPlayed(b.id);
      const played = await get();
      expect(at(played.updatedAt)).toBe(at(b.updatedAt));
      expect(at(played.playedAt)).toBeGreaterThan(0);
      await repo.saveTiles(b.id, []);
      expect(at((await get()).updatedAt)).toBeGreaterThan(at(b.updatedAt));
    });

    it('la file de tri garde l’ordre et l’état', async () => {
      const item = (uri: string, rank: number): QueueItem => ({
        uri, rank, name: uri, artist: 'A', durationMs: 1, imageUrl: null, state: 'waiting', inRun: true, skips: 0, handledAt: null,
      });
      await repo.saveQueue([item('b', 2), item('a', 1), item('c', 3)]);
      await repo.saveQueue([{ ...item('a', 1), state: 'skipped', skips: 1, inRun: false }]);
      await repo.removeFromQueue(['c']);
      const list = await repo.listQueue();
      expect(list.map((q) => [q.uri, q.state, q.skips, q.inRun])).toEqual([['a', 'skipped', 1, false], ['b', 'waiting', 0, true]]);
    });

    it('les épingles se remplacent, et partent avec leur ambiance', async () => {
      const [a, b] = await several(2);
      await repo.savePins([{ slot: 1, ambianceId: a }, { slot: 9, ambianceId: b }]);
      await repo.savePins([{ slot: 1, ambianceId: b }, { slot: 2, ambianceId: a }]);
      expect(await repo.listPins()).toEqual([{ slot: 1, ambianceId: b }, { slot: 2, ambianceId: a }]);
      await repo.deleteAmbiance(b);
      expect(await repo.listPins()).toEqual([{ slot: 2, ambianceId: a }]);
    });

    it('les recommandations retirées ou ajoutées se retrouvent', async () => {
      const r = { kind: 'playlist' as const, id: 'x', name: 'X', owner: null, place: null, hidden: true };
      await repo.saveRecoEdit(r);
      await repo.saveRecoEdit({ ...r, hidden: false });
      expect(await repo.listRecoEdits()).toEqual([{ ...r, hidden: false }]);
    });

    it('deleteAmbiance cascades entries', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1'));
      await repo.deleteAmbiance(a.id);
      expect(await repo.listEntries(a.id)).toEqual([]);
      expect(await repo.listAllEntries()).toEqual([]);
    });
  });
}

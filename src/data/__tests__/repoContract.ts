import type { LibraryRepo } from '../repo';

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

    const tiles = (ambianceId: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({ position: i, ambianceId, label: null }));

    it('upsert then list', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { rating: 'perfect' }));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { rating: 'ok', name: 'Nouveau' }));
      const list = await repo.listEntries(a.id);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ name: 'Nouveau', rating: 'ok', skipCount: 0 });
      expect(await repo.entriesForTrack('spotify:track:1')).toHaveLength(1);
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

    it('listToReview excludes discarded and zero-skip', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:zero'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:one', { skipCount: 1 }));
      await repo.upsertEntry(entry(a.id, 'spotify:track:three', { skipCount: 3 }));
      await repo.upsertEntry(entry(a.id, 'spotify:track:gone', { skipCount: 5, status: 'discarded' }));
      const review = await repo.listToReview();
      expect(review.map((e) => e.trackUri)).toEqual(['spotify:track:three', 'spotify:track:one']);
    });

    it('resetSkips', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1', { skipCount: 4 }));
      await repo.resetSkips(a.id, 'spotify:track:1');
      expect((await repo.listEntries(a.id))[0].skipCount).toBe(0);
      expect(await repo.listToReview()).toHaveLength(0);
    });

    it('merge keeps target on conflict and repoints tiles', async () => {
      const src = await repo.saveAmbiance(amb('Taverne', 'bruyante'));
      const dst = await repo.saveAmbiance(amb('Taverne', 'calme'));
      await repo.upsertEntry(entry(src.id, 'spotify:track:both', { name: 'Source' }));
      await repo.upsertEntry(entry(dst.id, 'spotify:track:both', { name: 'Cible' }));
      await repo.upsertEntry(entry(src.id, 'spotify:track:only', { name: 'Seul' }));
      const board = await repo.saveBoard({ name: 'B' });
      await repo.saveTiles(board.id, [
        ...tiles(src.id, 5),
      ]);
      await repo.mergeAmbiances(src.id, dst.id);
      const list = await repo.listEntries(dst.id);
      expect(list).toHaveLength(2);
      expect(list.find((e) => e.trackUri === 'spotify:track:both')?.name).toBe('Cible');
      expect(list.find((e) => e.trackUri === 'spotify:track:only')?.name).toBe('Seul');
      expect((await repo.listAmbiances()).map((a) => a.id)).not.toContain(src.id);
      const t = await repo.listTiles(board.id);
      expect(t).toHaveLength(5);
      expect(t.every((x) => x.ambianceId === dst.id)).toBe(true);
    });

    it('setActiveBoard leaves exactly one active', async () => {
      const b1 = await repo.saveBoard({ name: 'Un' });
      const b2 = await repo.saveBoard({ name: 'Deux' });
      expect(await repo.getActiveBoard()).toBeNull();
      await repo.setActiveBoard(b1.id);
      await repo.setActiveBoard(b2.id);
      const boards = await repo.listBoards();
      expect(boards.filter((b) => b.isActive).map((b) => b.id)).toEqual([b2.id]);
      expect((await repo.getActiveBoard())?.board.id).toBe(b2.id);
    });

    it('saveTiles rejects 4 and 9 tiles', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      const b = await repo.saveBoard({ name: 'B' });
      await expect(repo.saveTiles(b.id, tiles(a.id, 4))).rejects.toThrow('Entre 5 et 8 tuiles');
      await expect(repo.saveTiles(b.id, tiles(a.id, 9))).rejects.toThrow('Entre 5 et 8 tuiles');
      await repo.saveTiles(b.id, tiles(a.id, 6));
      await repo.saveTiles(b.id, tiles(a.id, 5));
      expect(await repo.listTiles(b.id)).toHaveLength(5);
    });

    it('deleteAmbiance cascades entries', async () => {
      const a = await repo.saveAmbiance(amb('Forêt'));
      await repo.upsertEntry(entry(a.id, 'spotify:track:1'));
      await repo.deleteAmbiance(a.id);
      expect(await repo.listEntries(a.id)).toEqual([]);
      expect(await repo.entriesForTrack('spotify:track:1')).toEqual([]);
    });
  });
}

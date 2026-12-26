import { createMemoryRepo } from '@/data/memoryRepo';
import type { TrackSummary } from '@/spotify/catalog';
import { createTriageStore } from '../triageStore';

const track = (n: number): TrackSummary => ({
  uri: `spotify:track:${n}`,
  name: `T${n}`,
  artist: 'A',
  durationMs: 1000 * n,
  imageUrl: null,
});
const base = { color: '#E5484D', icon: 'tree', volumeOffset: 0 };

async function setup() {
  const repo = createMemoryRepo();
  const a = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Calme' });
  const b = await repo.saveAmbiance({ ...base, place: 'Cave', nuance: 'Humide' });
  return { repo, a, b, store: createTriageStore(repo) };
}

test('load filters tracks already sorted in target', async () => {
  const { repo, a, store } = await setup();
  const e = { ambianceId: a.id, name: 'x', artist: 'A', durationMs: 1, rating: null };
  await repo.upsertEntry({ ...e, trackUri: 'spotify:track:1', status: 'kept' });
  await repo.upsertEntry({ ...e, trackUri: 'spotify:track:2', status: 'discarded' });
  await store.getState().load([track(1), track(2), track(3)], a.id);
  expect(store.getState().queue.map((t) => t.uri)).toEqual(['spotify:track:3']);
  expect(store.getState().index).toBe(0);
  expect(store.getState().targetAmbianceId).toBe(a.id);
});

test('load drops local files and duplicates', async () => {
  const { store } = await setup();
  const local = { ...track(9), uri: 'spotify:local:a:b:c:1' };
  await store.getState().load([track(1), local, track(1), track(2)]);
  expect(store.getState().queue.map((t) => t.uri)).toEqual(['spotify:track:1', 'spotify:track:2']);
});

test('assign upserts kept for each ambiance and advances', async () => {
  const { repo, a, b, store } = await setup();
  await store.getState().load([track(1), track(2)]);
  await store.getState().assign([a.id, b.id]);
  expect(store.getState().index).toBe(1);
  const entries = await repo.entriesForTrack('spotify:track:1');
  expect(entries.map((e) => [e.ambianceId, e.status, e.name, e.durationMs]).sort()).toEqual(
    [
      [a.id, 'kept', 'T1', 1000],
      [b.id, 'kept', 'T1', 1000],
    ].sort(),
  );
});

test('discard with target upserts discarded', async () => {
  const { repo, a, store } = await setup();
  await store.getState().load([track(1), track(2)], a.id);
  await store.getState().discard();
  const entries = await repo.entriesForTrack('spotify:track:1');
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({ ambianceId: a.id, status: 'discarded' });
  expect(store.getState().index).toBe(1);
});

test('discard without target only advances', async () => {
  const { repo, store } = await setup();
  await store.getState().load([track(1), track(2)]);
  await store.getState().discard();
  expect(await repo.entriesForTrack('spotify:track:1')).toEqual([]);
  expect(store.getState().index).toBe(1);
});

test('skip advances without writing', async () => {
  const { repo, store } = await setup();
  await store.getState().load([track(1), track(2)]);
  store.getState().skip();
  expect(store.getState().index).toBe(1);
  expect(await repo.entriesForTrack('spotify:track:1')).toEqual([]);
});

test('enqueue appends without resetting position', async () => {
  const { store } = await setup();
  await store.getState().load([track(1), track(2)]);
  store.getState().skip();
  store.getState().enqueue([track(2), track(3)]);
  expect(store.getState().queue.map((t) => t.uri)).toEqual([
    'spotify:track:1',
    'spotify:track:2',
    'spotify:track:3',
  ]);
  expect(store.getState().index).toBe(1);
});

test('pinned max 9', async () => {
  const { store } = await setup();
  store.getState().setPinned(Array.from({ length: 12 }, (_, i) => `a${i}`));
  expect(store.getState().pinned).toHaveLength(9);
  store.getState().pin('extra');
  expect(store.getState().pinned).toHaveLength(9);
  store.getState().unpin('a0');
  store.getState().pin('extra');
  expect(store.getState().pinned).toHaveLength(9);
  expect(store.getState().pinned).toContain('extra');
  store.getState().pin('extra');
  expect(store.getState().pinned.filter((p) => p === 'extra')).toHaveLength(1);
});

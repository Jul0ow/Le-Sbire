jest.mock('@/data/supabase', () => ({ supabase: {} }));

import { QueryClient } from '@tanstack/react-query';

import { createMemoryRepo } from '@/data/memoryRepo';
import { keys } from '@/data/queries';
import { GoneError } from '@/data/repo';
import type { TrackEntry } from '@/domain/types';
import type { TrackSummary } from '@/spotify/catalog';

import { asideOf, createQueueStore, currentOf, runOf, skippedOf } from '../queueStore';

const track = (n: number): TrackSummary => ({ uri: `spotify:track:${n}`, name: `T${n}`, artist: 'A', durationMs: 1000, imageUrl: null });
const base = { color: '#000', icon: 'x', volumeOffset: 0 };

async function setup() {
  const repo = createMemoryRepo();
  const foret = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'calme' });
  const mer = await repo.saveAmbiance({ ...base, place: 'Mer', nuance: 'tempête' });
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  qc.setQueryData<TrackEntry[]>(keys.allEntries, []);
  const store = createQueueStore(repo, qc, () => '2026-12-28T20:00:00Z');
  await store.getState().load();
  const s = () => store.getState();
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { repo, qc, foret: foret.id, mer: mer.id, store, s, flush, now: () => currentOf(s().items)?.name };
}

test('envoyer au tri ignore les doublons, les épisodes et ceux déjà en attente', async () => {
  const { s, repo, flush } = await setup();
  s().send([track(1), track(2), track(1), { ...track(3), uri: 'spotify:episode:3' }]);
  s().send([track(2), track(4)]);
  expect(s().items.map((q) => q.name)).toEqual(['T1', 'T2', 'T4']);
  await flush();
  expect((await repo.listQueue()).map((q) => q.name)).toEqual(['T1', 'T2', 'T4']);
});

test('annuler un envoi ne retire pas ce qui a été trié entre-temps', async () => {
  const { s, foret } = await setup();
  s().send([track(1)]);
  const undo = s().send([track(2), track(3)]);
  s().file(foret, 'Forêt');
  s().file(foret, 'Forêt');
  undo();
  expect(s().items.map((q) => [q.name, q.state])).toEqual([['T1', 'filed'], ['T2', 'filed']]);
});

test('ranger, passer, écarter font avancer ; annuler revient et défait le rangement', async () => {
  const { s, foret, repo, now, flush } = await setup();
  s().send([track(1), track(2), track(3)]);
  s().file(foret, 'Forêt · calme');
  expect(s().last).toBe('Rangé dans Forêt · calme');
  s().skip();
  s().discard();
  expect(now()).toBeUndefined();
  await flush();
  expect((await repo.listQueue()).map((q) => [q.state, q.skips])).toEqual([['filed', 0], ['skipped', 1], ['discarded', 0]]);
  s().undo();
  s().undo();
  expect(now()).toBe('T2');
  expect(s().last).toBe('Rangé dans Forêt · calme');
  s().undo();
  expect(now()).toBe('T1');
  expect(s().last).toBeNull();
  await flush();
  expect(await repo.listAllEntries()).toEqual([]);
  expect((await repo.listQueue()).map((q) => [q.state, q.skips])).toEqual([['waiting', 0], ['waiting', 0], ['waiting', 0]]);
});

test('une ambiance qui contient déjà le morceau ne fait rien', async () => {
  const { s, foret, now } = await setup();
  s().send([track(1), track(2)]);
  s().fileAndStay(foret, 'Forêt');
  s().file(foret, 'Forêt');
  expect(now()).toBe('T1');
});

test('Maj range sans avancer, une deuxième fois retire, et « Suivant » compte un morceau rangé', async () => {
  const { s, foret, mer, now, repo, flush } = await setup();
  s().send([track(1), track(2)]);
  s().fileAndStay(foret, 'Forêt');
  s().fileAndStay(mer, 'Mer');
  expect(now()).toBe('T1');
  expect(s().fresh).toEqual([foret, mer]);
  s().discard();
  expect(now()).toBe('T1');
  s().fileAndStay(foret, 'Forêt');
  expect(s().last).toBe('Retiré de Forêt');
  s().undo();
  expect(s().fresh).toEqual([foret, mer]);
  s().skip();
  expect(s().last).toBe('Rangé dans 2 ambiances');
  await flush();
  expect((await repo.listAllEntries()).map((e) => e.ambianceId).sort()).toEqual([foret, mer].sort());
  expect(s().items[0].state).toBe('filed');
  s().undo();
  expect(now()).toBe('T1');
  expect(s().fresh).toEqual([foret, mer]);
});

test('reprendre un morceau écarté d’une ambiance garde sa note, et l’annulation le remet écarté', async () => {
  const { s, qc, foret, repo, flush } = await setup();
  const old: TrackEntry = { ambianceId: foret, trackUri: 'spotify:track:1', name: 'T1', artist: 'A', durationMs: 1000, status: 'discarded', rating: 'ok', skipCount: 2 };
  await repo.upsertEntry(old);
  qc.setQueryData(keys.allEntries, [old]);
  s().send([track(1)]);
  s().file(foret, 'Forêt');
  await flush();
  expect((await repo.listAllEntries())[0]).toMatchObject({ status: 'kept', rating: 'ok', skipCount: 2 });
  s().undo();
  await flush();
  expect(await repo.listAllEntries()).toEqual([old]);
});

test('trier les morceaux passés met les autres de côté, puis les reprend', async () => {
  const { s, foret, now } = await setup();
  s().send([track(1), track(2), track(3)]);
  s().skip();
  s().file(foret, 'Forêt');
  s().sortSkipped();
  expect(runOf(s().items).map((q) => q.name)).toEqual(['T1']);
  expect(asideOf(s().items).map((q) => q.name)).toEqual(['T3']);
  s().skip();
  expect(now()).toBeUndefined();
  expect(skippedOf(s().items)[0].skips).toBe(2);
  s().resumeAside();
  expect(now()).toBe('T3');
  expect(runOf(s().items)).toHaveLength(1);
});

test('un nouvel envoi après un tri fini repart de 1', async () => {
  const { s, foret } = await setup();
  s().send([track(1), track(2)]);
  s().file(foret, 'Forêt');
  s().discard();
  s().send([track(3)]);
  expect(runOf(s().items).map((q) => q.name)).toEqual(['T3']);
  expect(s().items.map((q) => q.name)).toEqual(['T2', 'T3']);
});

test('une écriture ratée attend, garde l’ordre et repart avec Réessayer', async () => {
  const { s, foret, repo, flush } = await setup();
  s().send([track(1), track(2)]);
  await flush();
  const real = repo.upsertEntry;
  repo.upsertEntry = jest.fn().mockRejectedValue(new Error('réseau'));
  s().file(foret, 'Forêt');
  s().skip();
  await flush();
  expect(s().unsaved).toBe(true);
  expect((await repo.listQueue()).map((q) => q.state)).toEqual(['waiting', 'waiting']);
  repo.upsertEntry = real;
  s().retry();
  await flush();
  expect(s().unsaved).toBe(false);
  expect((await repo.listQueue()).map((q) => q.state)).toEqual(['filed', 'skipped']);
  expect(await repo.listAllEntries()).toHaveLength(1);
});

test('une ambiance supprimée ailleurs ne bloque pas la suite ; le morceau part dans À revoir', async () => {
  const { s, foret, mer, repo, qc, flush } = await setup();
  s().send([track(1), track(2)]);
  await flush();
  const real = repo.upsertEntry;
  repo.upsertEntry = async (e) => {
    if (e.ambianceId === foret) throw new GoneError();
    return real(e);
  };
  s().file(foret, 'Forêt');
  s().file(mer, 'Mer');
  await flush();
  expect(s().unsaved).toBe(false);
  expect((await repo.listQueue()).map((q) => q.state)).toEqual(['skipped', 'filed']);
  expect(await repo.listAllEntries()).toMatchObject([{ ambianceId: mer, trackUri: 'spotify:track:2' }]);
  expect(qc.getQueryData<TrackEntry[]>(keys.allEntries)).toHaveLength(1);
});

test('une relecture partie avant un rangement ne l’efface pas', async () => {
  const { s, foret, qc, flush } = await setup();
  s().send([track(1)]);
  let answer: (list: TrackEntry[]) => void = () => {};
  void qc.fetchQuery({ queryKey: keys.allEntries, queryFn: () => new Promise<TrackEntry[]>((r) => (answer = r)) });
  s().file(foret, 'Forêt');
  answer([]);
  await flush();
  expect(qc.getQueryData<TrackEntry[]>(keys.allEntries)).toHaveLength(1);
});

test('reprendre un morceau écarté garde les zappages comptés par le téléphone', async () => {
  const { s, foret, repo, qc, flush } = await setup();
  const { uri, name, artist, durationMs } = track(1);
  await repo.upsertEntry({ ambianceId: foret, trackUri: uri, name, artist, durationMs, status: 'discarded', rating: 'ok' });
  qc.setQueryData(keys.allEntries, await repo.listAllEntries());
  await repo.recordSkip(foret, uri);
  s().send([track(1)]);
  s().file(foret, 'Forêt');
  await flush();
  expect(await repo.listAllEntries()).toMatchObject([{ status: 'kept', rating: 'ok', skipCount: 1 }]);
});

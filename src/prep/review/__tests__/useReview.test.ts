jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/auth', () => ({ SpotifyAuthError: class extends Error {} }));
const mockPrefs = new Map<string, string>();
jest.mock('@/spotify/tokenStore', () => ({
  prefs: { get: async (k: string) => mockPrefs.get(k) ?? null, set: async (k: string, v: string) => void mockPrefs.set(k, v) },
}));
const mockStates = jest.fn();
jest.mock('@/spotify/catalog', () => ({ catalog: { trackStates: (u: string[]) => mockStates(u) } }));

import type { Ambiance, QueueItem, TrackEntry } from '@/domain/types';

import { checkTracks, groupReview, skippedNote, zappedNote } from '../useReview';

const entry = (ambianceId: string, n: number, more: Partial<TrackEntry> = {}): TrackEntry => ({
  ambianceId, trackUri: `spotify:track:${n}`, name: `T${n}`, artist: 'A', durationMs: 1, status: 'kept', rating: null, skipCount: 0, ...more,
});
const ambiances = [
  { id: 'f', place: 'Forêt', nuance: 'nuit' },
  { id: 'c', place: 'Combat', nuance: 'boss' },
] as Ambiance[];

test('un morceau disparu ne compte qu’une fois, avec toutes ses ambiances', () => {
  const r = groupReview(
    [{ uri: 'x', state: 'skipped' } as QueueItem, { uri: 'y', state: 'filed' } as QueueItem],
    [entry('f', 1), entry('c', 1, { skipCount: 2 }), entry('f', 2, { skipCount: 1 }), entry('f', 3, { status: 'discarded', skipCount: 4 })],
    ambiances,
    { 'spotify:track:1': { ok: false, image: null, at: 0 } },
  );
  expect(r.gone).toHaveLength(1);
  expect(r.gone[0].why).toBe('dans Forêt · nuit, Combat · boss');
  expect(r.zapped.map((e) => e.name)).toEqual(['T2']);
  expect(r.count).toBe(3);
});

test('ne redemande à Spotify que les morceaux inconnus ou anciens', async () => {
  mockStates.mockImplementation(async (u: string[]) => new Map(u.map((x) => [x, { available: x !== 'b', imageUrl: 'i' }])));
  await checkTracks(['a', 'b'], 0);
  const again = await checkTracks(['a', 'b', 'c'], 1000);
  expect(mockStates.mock.calls.map((c) => c[0])).toEqual([['a', 'b'], ['c']]);
  expect(again.b.ok).toBe(false);
  await checkTracks(['a'], 13 * 3600_000);
  expect(mockStates).toHaveBeenCalledTimes(3);
});

test('les remarques', () => {
  expect(skippedNote({ skips: 2, handledAt: 'x' } as QueueItem)).toBe('Passé deux fois');
  expect(skippedNote({ skips: 1, handledAt: new Date().toISOString() } as QueueItem)).toBe('Passé à l’instant');
  expect(zappedNote(entry('f', 1, { skipCount: 1 }), ambiances[0])).toBe('Zappé une fois dans Forêt · nuit');
});

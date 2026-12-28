jest.mock('@/data/supabase', () => ({ supabase: {} }));

import { act } from '@testing-library/react-native';

import type { TrackEntry } from '@/domain/types';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { createMemoryRepo } from '../memoryRepo';
import { keys, useAllEntries, useCreateBoard, usePutEntry } from '../queries';

const base = { color: '#000', icon: 'x', volumeOffset: 0 };
const entry: Omit<TrackEntry, 'ambianceId'> = { trackUri: 'spotify:track:1', name: 'T', artist: 'A', durationMs: 1000, status: 'kept', rating: null, skipCount: 0 };

type Hooks = { put: ReturnType<typeof usePutEntry>; reset: ReturnType<typeof usePutEntry>; create: ReturnType<typeof useCreateBoard> };

async function setup() {
  const repo = createMemoryRepo();
  const a = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'calme' });
  const e: TrackEntry = { ...entry, ambianceId: a.id };
  await repo.upsertEntry(e);
  const hooks = {} as Hooks;
  function Probe({ into }: { into: (h: Hooks) => void }) {
    useAllEntries();
    into({ put: usePutEntry(), reset: usePutEntry({ skips: true }), create: useCreateBoard() });
    return null;
  }
  const { queryClient } = await renderWithProviders(<Probe into={(h) => Object.assign(hooks, h)} />, { repo });
  await act(async () => {});
  return { repo, e, hooks, qc: queryClient };
}

test('noter un morceau n’efface pas les zappages comptés par le téléphone', async () => {
  const { repo, e, hooks } = await setup();
  await repo.recordSkip(e.ambianceId, e.trackUri);
  await act(async () => void (await hooks.put.mutateAsync({ ...e, rating: 'ok' })));
  expect(await repo.listAllEntries()).toMatchObject([{ rating: 'ok', skipCount: 1 }]);
  await act(async () => void (await hooks.reset.mutateAsync({ ...e, skipCount: 0 })));
  expect(await repo.listAllEntries()).toMatchObject([{ skipCount: 0 }]);
});

test('une relecture qui rend l’ancienne liste est rattrapée après l’écriture', async () => {
  const { repo, e, hooks, qc } = await setup();
  const real = repo.upsertEntry;
  let land = () => {};
  repo.upsertEntry = async (x) => {
    await new Promise<void>((r) => (land = r));
    return real(x);
  };
  await act(async () => hooks.put.mutate({ ...e, rating: 'perfect' }));
  await act(async () => qc.refetchQueries({ queryKey: keys.allEntries }));
  await act(async () => land());
  await act(async () => {});
  expect(qc.getQueryData(keys.allEntries)).toMatchObject([{ rating: 'perfect' }]);
});

test('une copie de tableau ratée ne laisse rien, et le nouvel essai n’en crée qu’un', async () => {
  const { repo, e, hooks } = await setup();
  const real = { saveTiles: repo.saveTiles, deleteBoard: repo.deleteBoard };
  const down = async () => {
    throw new Error('réseau');
  };
  const copy = { name: 'Copie', tiles: [{ position: 0, ambianceId: e.ambianceId, label: null }] };
  const attempt = () => act(async () => void (await hooks.create.mutateAsync(copy).catch(() => {})));
  repo.saveTiles = down;
  await attempt();
  expect(await repo.listBoards()).toEqual([]);
  repo.deleteBoard = down;
  await attempt();
  Object.assign(repo, real);
  await attempt();
  expect(await repo.listBoards()).toHaveLength(1);
  expect(await repo.listAllTiles()).toHaveLength(1);
});

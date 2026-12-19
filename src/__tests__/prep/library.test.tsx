const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'x' }),
}));

jest.mock('@/data/supabase', () => ({ supabase: {} }));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createMemoryRepo } from '@/data/memoryRepo';
import { RepoProvider } from '@/data/queries';
import type { LibraryRepo } from '@/data/repo';
import Library from '../../../app/prep/library';

const base = { color: '#E5484D', icon: 'tree', volumeOffset: 0 };
const entry = (ambianceId: string, trackUri: string) => ({
  ambianceId,
  trackUri,
  name: trackUri,
  artist: 'A',
  durationMs: 1000,
  status: 'kept' as const,
  rating: null,
});

function wrap(repo: LibraryRepo, ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RepoProvider repo={repo}>{ui}</RepoProvider>
    </QueryClientProvider>,
  );
}

test('groups by place', async () => {
  const repo = createMemoryRepo();
  await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Calme' });
  await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Hostile' });
  await repo.saveAmbiance({ ...base, place: 'Taverne', nuance: 'Joyeuse' });
  await wrap(repo, <Library />);
  expect(await screen.findByText('Forêt')).toBeTruthy();
  expect(screen.getAllByText('Forêt')).toHaveLength(1);
  expect(screen.getByText('Taverne')).toBeTruthy();
  expect(screen.getByText('Calme')).toBeTruthy();
  expect(screen.getByText('Hostile')).toBeTruthy();
});

test('empty badge on ambiance without kept tracks', async () => {
  const repo = createMemoryRepo();
  const a = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Calme' });
  await repo.saveAmbiance({ ...base, place: 'Cave', nuance: 'Humide' });
  await repo.upsertEntry(entry(a.id, 'spotify:track:1'));
  await wrap(repo, <Library />);
  await screen.findByText('Calme');
  expect(screen.getAllByText('vide')).toHaveLength(1);
  expect(screen.getByText('1 morceau')).toBeTruthy();
});

test('create ambiance appears in list', async () => {
  const repo = createMemoryRepo();
  await wrap(repo, <Library />);
  await fireEvent.changeText(await screen.findByPlaceholderText('Lieu'), 'Donjon');
  await fireEvent.changeText(screen.getByPlaceholderText('Nuance'), 'Sinistre');
  await fireEvent.press(screen.getByRole('button', { name: 'Créer' }));
  expect(await screen.findByText('Donjon')).toBeTruthy();
  expect(screen.getByText('Sinistre')).toBeTruthy();
  expect(await repo.listAmbiances()).toHaveLength(1);
});

test('merge moves tracks to target', async () => {
  const repo = createMemoryRepo();
  const src = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Calme' });
  const dst = await repo.saveAmbiance({ ...base, place: 'Cave', nuance: 'Humide' });
  await repo.upsertEntry(entry(src.id, 'spotify:track:1'));
  await wrap(repo, <Library />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Fusionner Forêt Calme' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Vers Cave Humide' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer' }));
  await waitFor(async () => expect(await repo.listAmbiances()).toHaveLength(1));
  expect((await repo.listEntries(dst.id)).map((e) => e.trackUri)).toEqual(['spotify:track:1']);
  expect(await repo.listEntries(src.id)).toEqual([]);
});

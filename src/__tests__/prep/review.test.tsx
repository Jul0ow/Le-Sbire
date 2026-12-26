jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/player', () => ({
  getDevices: jest.fn().mockResolvedValue([]),
  play: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/spotify/tokenStore', () => ({
  prefs: {
    get: jest.fn(() => Promise.resolve('dev1')),
    set: jest.fn(() => Promise.resolve()),
  },
}));

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createMemoryRepo } from '@/data/memoryRepo';
import { SpotifyError } from '@/spotify/client';
import * as player from '@/spotify/player';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import Review from '../../../app/prep/review';

async function setup() {
  const repo = createMemoryRepo();
  const a = await repo.saveAmbiance({
    place: 'Forêt',
    nuance: 'Calme',
    color: '#E5484D',
    icon: 'tree',
    volumeOffset: 0,
  });
  await repo.upsertEntry({
    ambianceId: a.id,
    trackUri: 'spotify:track:1',
    name: 'Zappé',
    artist: 'Art',
    durationMs: 100000,
    status: 'kept',
    rating: null,
  });
  await repo.recordSkip(a.id, 'spotify:track:1');
  await repo.recordSkip(a.id, 'spotify:track:1');
  return { repo, a };
}

test('review keep resets skips and removes row', async () => {
  const { repo, a } = await setup();
  await renderWithProviders(<Review />, { repo });
  expect(await screen.findByText('Zappé')).toBeTruthy();
  expect(screen.getByText('2 zappages')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Garder Zappé'));
  await waitFor(() => expect(screen.queryByText('Zappé')).toBeNull());
  const [e] = await repo.listEntries(a.id);
  expect(e.skipCount).toBe(0);
  expect(e.status).toBe('kept');
});

test('review discard marks discarded', async () => {
  const { repo, a } = await setup();
  await renderWithProviders(<Review />, { repo });
  await fireEvent.press(await screen.findByLabelText('Écarter Zappé'));
  await waitFor(() => expect(screen.queryByText('Zappé')).toBeNull());
  const [e] = await repo.listEntries(a.id);
  expect(e.status).toBe('discarded');
});

test('« Changer d’appareil » shows the device picker', async () => {
  const { repo } = await setup();
  await renderWithProviders(<Review />, { repo });
  await fireEvent.press(await screen.findByLabelText('Changer d’appareil'));
  expect(await screen.findByText('Choisis l’appareil où écouter l’extrait.')).toBeTruthy();
});

test('a vanished device (no_device) on Écouter falls back to the picker', async () => {
  (player.play as jest.Mock).mockRejectedValueOnce(new SpotifyError('Device not found', 404, 'no_device'));
  const { repo } = await setup();
  await renderWithProviders(<Review />, { repo });
  await fireEvent.press(await screen.findByLabelText('Écouter Zappé'));
  expect(await screen.findByText('Choisis l’appareil où écouter l’extrait.')).toBeTruthy();
  expect(screen.getByText('Aucun appareil Spotify actif')).toBeTruthy();
});

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/player', () => ({
  getDevices: jest.fn().mockResolvedValue([]),
  getState: jest.fn().mockResolvedValue(null),
  play: jest.fn().mockResolvedValue(undefined),
  pause: jest.fn().mockResolvedValue(undefined),
  resume: jest.fn().mockResolvedValue(undefined),
  seek: jest.fn().mockResolvedValue(undefined),
}));
const mockPrefs: Record<string, string> = {};
jest.mock('@/spotify/tokenStore', () => ({
  prefs: {
    get: jest.fn((k: string) => Promise.resolve(mockPrefs[k] ?? null)),
    set: jest.fn((k: string, v: string) => {
      mockPrefs[k] = v;
      return Promise.resolve();
    }),
  },
}));

import { Platform } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createMemoryRepo } from '@/data/memoryRepo';
import { SpotifyError } from '@/spotify/client';
import * as player from '@/spotify/player';
import { getTriageStore } from '@/prep/useTriage';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import Triage from '../../../app/prep/triage';

const listeners: Record<string, ((e: unknown) => void)[]> = {};
const g = globalThis as unknown as Record<string, unknown>;
const realWindow = g.window;
beforeAll(() => {
  Platform.OS = 'web';
  g.window = {
    addEventListener: (t: string, f: (e: unknown) => void) => (listeners[t] ??= []).push(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => {
      listeners[t] = (listeners[t] ?? []).filter((x) => x !== f);
    },
  };
});
afterAll(() => {
  g.window = realWindow;
  Platform.OS = 'ios';
});
const press = (key: string) =>
  act(async () => {
    (listeners.keydown ?? []).forEach((f) => f({ key, preventDefault: () => {}, target: null }));
  });

const base = { color: '#E5484D', icon: 'tree', volumeOffset: 0 };
const track = (n: number) => ({
  uri: `spotify:track:${n}`,
  name: `Titre${n}`,
  artist: 'Art',
  durationMs: 100000,
  imageUrl: null,
});

async function setup() {
  const repo = createMemoryRepo();
  const a = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: 'Calme' });
  mockPrefs.pinnedAmbiances = JSON.stringify([a.id]);
  mockPrefs.lastDeviceId = 'dev1';
  const store = getTriageStore(repo);
  await store.getState().load([track(1), track(2)]);
  await renderWithProviders(<Triage />, { repo });
  await screen.findByText('Titre1');
  return { repo, a, store };
}

test('key 1 assigns to first pinned ambiance', async () => {
  const { repo, a } = await setup();
  await press('1');
  await screen.findByText('Titre2');
  const entries = await repo.entriesForTrack('spotify:track:1');
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({ ambianceId: a.id, status: 'kept' });
});

test('plays excerpt from 30% on the chosen device', async () => {
  await setup();
  await waitFor(() =>
    expect(player.play).toHaveBeenCalledWith({
      deviceId: 'dev1',
      uris: ['spotify:track:1'],
      positionMs: 30000,
    }),
  );
});

test('right arrow skips, queue end shows File terminée', async () => {
  await setup();
  await press('ArrowRight');
  await screen.findByText('Titre2');
  await press('ArrowRight');
  expect(await screen.findByText('File terminée')).toBeTruthy();
});

test('« Changer d’appareil » forgets the remembered device and shows the picker', async () => {
  await setup();
  await fireEvent.press(screen.getByLabelText('Changer d’appareil'));
  expect(await screen.findByText('Choisis l’appareil où écouter les extraits.')).toBeTruthy();
  expect(mockPrefs.lastDeviceId).toBe('');
});

test('a vanished device (no_device) falls back to the picker', async () => {
  (player.play as jest.Mock).mockRejectedValueOnce(new SpotifyError('Device not found', 404, 'no_device'));
  const repo = createMemoryRepo();
  mockPrefs.lastDeviceId = 'gone';
  await getTriageStore(repo).getState().load([track(1)]);
  await renderWithProviders(<Triage />, { repo });
  expect(await screen.findByText('Choisis l’appareil où écouter les extraits.')).toBeTruthy();
  expect(screen.getByText('Aucun appareil Spotify actif')).toBeTruthy();
  expect(mockPrefs.lastDeviceId).toBe('');
});

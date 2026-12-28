jest.mock('@/spotify/auth', () => ({ SpotifyAuthError: class extends Error {} }));
const mockPrefs = new Map<string, string>();
jest.mock('@/spotify/tokenStore', () => ({
  LAST_DEVICE_KEY: 'lastDeviceId',
  prefs: { get: async (k: string) => mockPrefs.get(k) ?? null, set: async (k: string, v: string) => void mockPrefs.set(k, v) },
}));

import { SpotifyError } from '@/spotify/client';
import type { Device, PlaybackState } from '@/spotify/player';

import { createListener, NO_DEVICE, positionAt } from '../listener';

const track = (n: number) => ({ uri: `spotify:track:${n}`, name: `T${n}`, artist: 'A', durationMs: 200_000 });
const device = (id: string, isActive = false): Device => ({ id, name: id, type: 'Computer', isActive, volumePercent: 50, supportsVolume: true });

function setup(devices: Device[] = [device('pc', true)]) {
  const calls: string[] = [];
  const gates: (() => void)[] = [];
  let slow = false;
  let state: PlaybackState | null = null;
  const log = async (c: string) => {
    calls.push(c);
    if (slow) await new Promise<void>((r) => gates.push(r));
  };
  const player = {
    getDevices: jest.fn(async () => devices),
    getState: jest.fn(async () => state),
    play: jest.fn((o: { deviceId: string; uris: string[]; positionMs?: number }) => log(`play ${o.deviceId} ${o.uris[0].slice(-1)} ${o.positionMs}`)),
    pause: jest.fn((d: string) => log(`pause ${d}`)),
    resume: jest.fn((d: string) => log(`resume ${d}`)),
    seek: jest.fn((d: string, ms: number) => log(`seek ${d} ${ms}`)),
  };
  let time = 0;
  const store = createListener(player, () => time);
  const flush = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };
  return {
    s: () => store.getState(),
    calls,
    player,
    flush,
    devices,
    tick: (ms: number) => (time += ms),
    pos: () => positionAt(store.getState(), time),
    slow: (v: boolean) => (slow = v),
    release: () => gates.shift()?.(),
    spotify: (v: PlaybackState | null) => (state = v),
  };
}

beforeEach(() => mockPrefs.clear());

test('lance le morceau à sa position, en une seule commande', async () => {
  const t = setup();
  t.s().play(track(1), 60_000);
  await t.flush();
  expect(t.calls).toEqual(['play pc 1 60000']);
});

test('un enchaînement rapide n’envoie que le premier et le dernier, l’un après l’autre', async () => {
  const t = setup();
  await t.s().findDevices();
  t.slow(true);
  t.s().play(track(1));
  await t.flush();
  for (const n of [2, 3, 4]) t.s().play(track(n));
  await t.flush();
  expect(t.calls).toEqual(['play pc 1 0']);
  t.release();
  await t.flush();
  expect(t.calls).toEqual(['play pc 1 0', 'play pc 4 0']);
  expect(t.s().current?.name).toBe('T4');
});

test('recule de 30 s, sans descendre sous 0', async () => {
  const t = setup();
  t.s().play(track(1), 50_000);
  await t.flush();
  t.tick(5000);
  t.s().back();
  await t.flush();
  expect(t.pos()).toBe(25_000);
  t.s().back();
  await t.flush();
  expect(t.calls.slice(1)).toEqual(['seek pc 25000', 'seek pc 0']);
});

test('pause puis reprise repartent au même endroit', async () => {
  const t = setup();
  t.s().play(track(1));
  await t.flush();
  t.tick(8000);
  t.s().toggle();
  await t.flush();
  t.tick(60_000);
  expect(t.pos()).toBe(8000);
  t.s().toggle();
  await t.flush();
  expect(t.calls).toEqual(['play pc 1 0', 'pause pc', 'play pc 1 8000']);
});

test('sans appareil, le dit ; en choisir un relance le morceau et le retient', async () => {
  const t = setup([]);
  t.s().play(track(1), 1000);
  await t.flush();
  expect(t.s()).toMatchObject({ error: NO_DEVICE, playing: false, deviceId: null });
  t.s().chooseDevice('salon');
  await t.flush();
  expect(t.calls).toEqual(['play salon 1 1000']);
  expect(mockPrefs.get('lastDeviceId')).toBe('salon');
  expect(t.s().error).toBeNull();
});

test('reprend le dernier appareil choisi, sinon celui qui est actif', async () => {
  mockPrefs.set('lastDeviceId', 'salon');
  const t = setup([device('pc', true), device('salon')]);
  await t.s().findDevices();
  expect(t.s().deviceId).toBe('salon');
  mockPrefs.set('lastDeviceId', 'parti');
  const u = setup([device('tel'), device('pc', true)]);
  await u.s().findDevices();
  expect(u.s().deviceId).toBe('pc');
});

test('plusieurs appareils et aucun actif : on ne choisit pas à sa place', async () => {
  const t = setup([device('tel'), device('pc')]);
  await t.s().findDevices();
  expect(t.s()).toMatchObject({ deviceId: null, error: null });
});

test('un appareil disparu en cours de route', async () => {
  const t = setup();
  await t.s().findDevices();
  t.player.play.mockRejectedValueOnce(new SpotifyError('x', 404, 'no_device'));
  t.s().play(track(1));
  await t.flush();
  expect(t.s()).toMatchObject({ error: NO_DEVICE, deviceId: null, playing: false });
});

test('la fin du morceau est vue par la synchro, pas juste après une commande', async () => {
  const t = setup();
  t.s().play(track(1));
  await t.flush();
  t.spotify(null);
  t.tick(500);
  await t.s().sync();
  expect(t.s().playing).toBe(true);
  t.tick(5000);
  await t.s().sync();
  expect(t.s().playing).toBe(false);
});

test('quitter la page coupe la musique', async () => {
  const t = setup();
  t.s().play(track(1));
  await t.flush();
  t.s().stop();
  await t.flush();
  expect(t.calls).toEqual(['play pc 1 0', 'pause pc']);
  expect(t.s().current).toBeNull();
});

test('un morceau que Spotify remplace par une autre édition joue toujours', async () => {
  const t = setup();
  const state = { deviceId: 'pc', volumePercent: 50, isPlaying: true, trackUri: 'spotify:track:9', progressMs: 9000, durationMs: 201_000 };
  t.s().play(track(1));
  await t.flush();
  t.tick(5000);
  t.spotify({ ...state, linkedFrom: 'spotify:track:1' });
  await t.s().sync();
  expect(t.s()).toMatchObject({ playing: true, positionMs: 9000 });
  t.spotify({ ...state, trackName: 'T1' });
  await t.s().sync();
  expect(t.s().playing).toBe(true);
  t.spotify({ ...state, trackName: 'Autre' });
  await t.s().sync();
  expect(t.s().playing).toBe(false);
});

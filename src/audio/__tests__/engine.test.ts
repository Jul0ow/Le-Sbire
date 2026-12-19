import { createMemoryRepo } from '../../data/memoryRepo';
import type { LibraryRepo } from '../../data/repo';
import type { TrackEntry } from '../../domain/types';
import type { PlaybackState } from '../../spotify/player';
import { SpotifyError } from '../../spotify/client';
import type { FadeDeps, FadeOptions } from '../fader';
import { ADOPT_SETTLE_MS, createEngine } from '../engine';

type Fade = (
  from: number,
  to: number,
  deps: FadeDeps,
  opts?: FadeOptions,
) => Promise<'done' | 'aborted' | 'unsupported'>;

function entry(ambianceId: string, n: number): Omit<TrackEntry, 'skipCount'> {
  return {
    ambianceId,
    trackUri: `spotify:track:${ambianceId}${n}`,
    name: `T${n}`,
    artist: 'A',
    durationMs: 1000,
    status: 'kept',
    rating: null,
  };
}

async function setup(opts: { offsetB?: number } = {}) {
  const repo: LibraryRepo = createMemoryRepo();
  const a = await repo.saveAmbiance({ place: 'Taverne', nuance: 'calme', color: '#000', icon: 'x', volumeOffset: 0 });
  const b = await repo.saveAmbiance({
    place: 'Forêt',
    nuance: 'tension',
    color: '#111',
    icon: 'y',
    volumeOffset: opts.offsetB ?? -10,
  });
  const empty = await repo.saveAmbiance({ place: 'Vide', nuance: '', color: '#222', icon: 'z', volumeOffset: 0 });
  for (let i = 1; i <= 3; i++) {
    await repo.upsertEntry(entry(a.id, i));
    await repo.upsertEntry(entry(b.id, i));
  }

  const log: string[] = [];
  let state: PlaybackState | null = null;
  const player = {
    getDevices: jest.fn(async () => []),
    getState: jest.fn(async () => {
      log.push('getState');
      return state;
    }),
    play: jest.fn(async (o: { deviceId: string; uris: string[] }) => {
      log.push(`play:${o.uris[0]}`);
    }),
    pause: jest.fn(async (_id: string) => {
      log.push('pause');
    }),
    resume: jest.fn(async (_id: string) => {
      log.push('resume');
    }),
    next: jest.fn(async (_id: string) => {
      log.push('next');
    }),
    setVolume: jest.fn(async (_id: string, p: number) => {
      log.push(`vol:${p}`);
    }),
    seek: jest.fn(async (_id: string, _ms: number) => {}),
  };
  // Fondu instantané : un seul palier, directement au volume cible.
  const fade = jest.fn<ReturnType<Fade>, Parameters<Fade>>(async (from, to, deps, o) => {
    log.push(`fade:${from}->${to}`);
    if (o?.signal?.aborted) return 'aborted';
    await deps.setVolume(to);
    return 'done';
  });
  const clock = { now: 0 };
  const engine = createEngine({ player, repo, fade, rng: () => 0.5, now: () => clock.now, sleep: async () => {} });
  return {
    repo,
    player,
    fade,
    engine,
    log,
    clock,
    a,
    b,
    empty,
    setState: (s: PlaybackState | null) => {
      state = s;
    },
  };
}

const playing = (volumePercent: number, trackUri = 'spotify:track:old'): PlaybackState => ({
  deviceId: 'dev1',
  volumePercent,
  isPlaying: true,
  trackUri,
  progressMs: 0,
  durationMs: 1000,
});

describe('engine', () => {
  it('plays ordered uris on selected device with fade in to effective volume', async () => {
    const t = await setup({ offsetB: -10 });
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    await t.engine.getState().playAmbiance(t.b.id);

    expect(t.player.play).toHaveBeenCalledTimes(1);
    const call = t.player.play.mock.calls[0][0];
    expect(call.deviceId).toBe('dev1');
    expect([...call.uris].sort()).toEqual([1, 2, 3].map((i) => `spotify:track:${t.b.id}${i}`));
    // volume à 0 avant play, puis fondu entrant vers 50 − 10
    const playIdx = t.log.indexOf(`play:${call.uris[0]}`);
    expect(t.log.slice(playIdx - 1, playIdx + 3)).toEqual([
      'vol:0',
      `play:${call.uris[0]}`,
      'fade:0->40',
      'vol:40',
    ]);
    const s = t.engine.getState();
    expect(s.currentAmbianceId).toBe(t.b.id);
    expect(s.currentTrackUri).toBe(call.uris[0]);
    expect(s.isPlaying).toBe(true);
    expect(s.lastSetVolume).toBe(40);
    expect(s.error).toBeNull();
  });

  it('fades out current before switching', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    t.setState(playing(50));
    await t.engine.getState().playAmbiance(t.a.id);

    const fadeOut = t.log.indexOf('fade:50->0');
    const play = t.log.findIndex((l) => l.startsWith('play:'));
    expect(fadeOut).toBeGreaterThanOrEqual(0);
    expect(fadeOut).toBeLessThan(play);
    expect(t.log.slice(play + 1)).toEqual(['fade:0->50', 'vol:50']);
  });

  it('last tap wins', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    t.setState(playing(50));
    const p1 = t.engine.getState().playAmbiance(t.a.id);
    const p2 = t.engine.getState().playAmbiance(t.b.id);
    await Promise.all([p1, p2]);

    expect(t.player.play).toHaveBeenCalledTimes(1);
    expect(t.player.play.mock.calls[0][0].uris[0]).toContain(t.b.id);
    expect(t.engine.getState().currentAmbianceId).toBe(t.b.id);
  });

  it('hard cut when volume unsupported', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    t.fade.mockImplementation(async () => 'unsupported');
    await t.engine.getState().playAmbiance(t.a.id);

    expect(t.player.play).toHaveBeenCalledTimes(1);
    expect(t.engine.getState().volumeSupported).toBe(false);
    expect(t.engine.getState().error).toBeNull();

    t.fade.mockClear();
    t.player.setVolume.mockClear();
    t.setState(playing(50));
    await t.engine.getState().playAmbiance(t.b.id);
    expect(t.fade).not.toHaveBeenCalled();
    expect(t.player.setVolume).not.toHaveBeenCalled();
    expect(t.player.play).toHaveBeenCalledTimes(2);
  });

  it('adopts external volume change', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(60);
    expect(t.engine.getState().lastSetVolume).toBe(60);
    t.clock.now += ADOPT_SETTLE_MS + 1;
    t.setState({ ...playing(40), isPlaying: false });
    await t.engine.getState().playAmbiance(t.a.id);

    expect(t.engine.getState().master).toBe(40);
    expect(t.log).toContain('fade:0->40');
  });

  it('does not adopt a lagging volume read while our own fade settles', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    t.clock.now += ADOPT_SETTLE_MS + 1;
    t.setState(playing(50));
    // Fondu sortant de A interrompu au palier 25 par le tap sur B.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    t.fade.mockImplementationOnce(async (_from, _to, deps, o) => {
      await deps.setVolume(25);
      await gate;
      return o?.signal?.aborted ? 'aborted' : 'done';
    });
    const p1 = t.engine.getState().playAmbiance(t.a.id);
    await new Promise((r) => setTimeout(r, 0));
    expect(t.engine.getState().lastSetVolume).toBe(25);
    t.clock.now += 250;
    // /me/player en retard : renvoie encore un palier antérieur.
    t.setState(playing(30));
    const p2 = t.engine.getState().playAmbiance(t.b.id);
    release();
    await Promise.all([p1, p2]);

    expect(t.engine.getState().master).toBe(50);
    expect(t.player.play).toHaveBeenCalledTimes(1);
    expect(t.log).toContain('fade:0->40');
  });

  it('next records a skip', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    await t.engine.getState().playAmbiance(t.a.id);
    const current = t.engine.getState().currentTrackUri!;
    t.log.length = 0;

    await t.engine.getState().next();

    const entries = await t.repo.listEntries(t.a.id);
    expect(entries.find((e) => e.trackUri === current)?.skipCount).toBe(1);
    expect(t.player.next).toHaveBeenCalledWith('dev1');
    expect(t.log).toEqual(['fade:50->0', 'vol:0', 'next', 'fade:0->50', 'vol:50']);
  });

  it('no active device', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    t.player.play.mockRejectedValue(new SpotifyError('no device', 404, 'no_device', 'NO_ACTIVE_DEVICE'));
    await expect(t.engine.getState().playAmbiance(t.a.id)).resolves.toBeUndefined();
    expect(t.engine.getState().error).toBe('Aucun appareil Spotify actif');
  });

  it('empty ambiance sets error without network call', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.empty.id);

    expect(t.engine.getState().error).toBe('Ambiance vide');
    for (const fn of Object.values(t.player)) expect(fn).not.toHaveBeenCalled();
    expect(t.fade).not.toHaveBeenCalled();
  });
});

describe('engine (règles complémentaires)', () => {
  it('without a selected device, sets error and makes no network call', async () => {
    const t = await setup();
    await t.engine.getState().playAmbiance(t.a.id);
    expect(t.engine.getState().error).toBe('Aucun appareil Spotify actif');
    for (const fn of Object.values(t.player)) expect(fn).not.toHaveBeenCalled();
  });

  it('retry re-runs the failed action', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    t.player.play.mockRejectedValueOnce(new SpotifyError('net', 0, 'network'));
    await t.engine.getState().playAmbiance(t.a.id);
    expect(t.engine.getState().error).toBe('Connexion perdue');

    await t.engine.getState().retry();
    expect(t.engine.getState().error).toBeNull();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.engine.getState().currentAmbianceId).toBe(t.a.id);
  });

  it('togglePause pauses then resumes on the device', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.a.id);
    await t.engine.getState().togglePause();
    expect(t.player.pause).toHaveBeenCalledWith('dev1');
    expect(t.engine.getState().isPlaying).toBe(false);
    await t.engine.getState().togglePause();
    expect(t.player.resume).toHaveBeenCalledWith('dev1');
    expect(t.engine.getState().isPlaying).toBe(true);
  });

  it('sync updates current track and playing flag', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.a.id);
    t.setState({ ...playing(50, `spotify:track:${t.a.id}9`), isPlaying: false });
    await t.engine.getState().sync();
    expect(t.engine.getState().currentTrackUri).toBe(`spotify:track:${t.a.id}9`);
    expect(t.engine.getState().isPlaying).toBe(false);
  });

  it('a failing recordSkip does not block next', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.a.id);
    t.repo.recordSkip = jest.fn(async () => {
      throw new Error('db down');
    });
    await t.engine.getState().next();
    expect(t.player.next).toHaveBeenCalledWith('dev1');
    expect(t.engine.getState().error).toBeNull();
  });
});

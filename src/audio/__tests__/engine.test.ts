import { createMemoryRepo } from '../../data/memoryRepo';
import type { LibraryRepo } from '../../data/repo';
import type { TrackEntry } from '../../domain/types';
import type { PlaybackState } from '../../spotify/player';
import { SpotifyError } from '../../spotify/client';
import type { FadeDeps, FadeOptions } from '../fader';
import { withPhoneVolume } from '../phoneControl';
import { ADOPT_SETTLE_MS, CONTINUE_BEFORE_END_MS, createEngine, FADE_MS, SYNC_MS, type EngineState } from '../engine';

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
    transfer: jest.fn(async (id: string) => {
      log.push(`transfer:${id}`);
    }),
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

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('engine (fondus courts)', () => {
  it('no fade-out (and no wait) when the device is already at 0', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    t.setState(playing(0));
    await t.engine.getState().playAmbiance(t.a.id);
    expect(t.fade.mock.calls.map(([from, to]) => `${from}->${to}`)).toEqual(['0->50']);
    expect(t.player.play).toHaveBeenCalledTimes(1);
  });

  it('next makes no fade-out from 0', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(0);
    await t.engine.getState().playAmbiance(t.a.id);
    t.fade.mockClear();
    await t.engine.getState().next();
    expect(t.fade.mock.calls.filter(([, to]) => to === 0)).toEqual([]);
  });

  it('a master change during the fade-in is kept (M1)', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    t.fade.mockImplementationOnce(async (_from, to, deps) => {
      await deps.setVolume(25);
      await gate;
      await deps.setVolume(to);
      return 'done';
    });
    const p = t.engine.getState().playAmbiance(t.a.id);
    await tick();
    await t.engine.getState().setMaster(70);
    release();
    await p;
    expect(t.engine.getState().lastSetVolume).toBe(70);
    expect(t.log[t.log.length - 1]).toBe('vol:70');
  });

  it('refetches the ambiance volume offset on each play (M2)', async () => {
    const t = await setup({ offsetB: -10 });
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    await t.engine.getState().playAmbiance(t.b.id);
    expect(t.engine.getState().lastSetVolume).toBe(40);
    await t.repo.saveAmbiance({ ...t.b, volumeOffset: 0 });
    await t.engine.getState().playAmbiance(t.b.id);
    expect(t.engine.getState().lastSetVolume).toBe(50);
  });
});

describe('engine (enchaînement de la même ambiance)', () => {
  async function started() {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    await t.engine.getState().playAmbiance(t.a.id);
    const first = t.player.play.mock.calls[0][0].uris;
    t.log.length = 0;
    t.fade.mockClear();
    t.player.setVolume.mockClear();
    return { ...t, first, last: first[first.length - 1] };
  }
  const atEnd = (uri: string, remainingMs: number, isPlaying = true): PlaybackState => ({
    deviceId: 'dev1',
    volumePercent: 50,
    isPlaying,
    trackUri: uri,
    progressMs: 200000 - remainingMs,
    durationMs: 200000,
  });

  it('near-end window is sync + fade + 2 s', () => {
    expect(CONTINUE_BEFORE_END_MS).toBe(SYNC_MS + FADE_MS + 2000);
  });

  it('near the end of the last track: fade-out, fresh list, fade-in', async () => {
    const t = await started();
    t.setState(atEnd(t.last, CONTINUE_BEFORE_END_MS - 1000));
    await t.engine.getState().sync();

    expect(t.player.play).toHaveBeenCalledTimes(2);
    const call = t.player.play.mock.calls[1][0];
    expect(call.deviceId).toBe('dev1');
    expect([...call.uris].sort()).toEqual([...t.first].sort());
    // Récents en fin de liste : le morceau qui se termine ne repart pas en tête.
    expect(call.uris[0]).not.toBe(t.last);
    expect(call.uris.slice(-2)).toEqual([t.first[0], t.last]);
    // Passage en fondu, comme ⏭ : jamais de coupure nette.
    expect(t.log).toEqual(['getState', 'fade:50->0', 'vol:0', `play:${call.uris[0]}`, 'fade:0->50', 'vol:50']);
    const s = t.engine.getState();
    expect(s.currentAmbianceId).toBe(t.a.id);
    expect(s.currentTrackUri).toBe(call.uris[0]);
    expect(s.isPlaying).toBe(true);
    expect(s.error).toBeNull();
  });

  it('does not continue while the last track has more than the window left', async () => {
    const t = await started();
    t.setState(atEnd(t.last, CONTINUE_BEFORE_END_MS + 1000));
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(1);
  });

  it('does not continue before the last track of the list', async () => {
    const t = await started();
    t.setState(atEnd(t.first[1], 5000));
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(1);
  });

  it('continues when playback stopped by itself (state null)', async () => {
    const t = await started();
    t.setState(null);
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.engine.getState().isPlaying).toBe(true);
  });

  it('continues when playback stopped at the end of a track', async () => {
    const t = await started();
    t.setState({ ...atEnd(t.last, 0, false), progressMs: 0 });
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(2);
  });

  it('continues at the current effective volume', async () => {
    const t = await started();
    t.player.setVolume.mockClear();
    // Volume laissé bas (ex. fondu interrompu) : la nouvelle liste repart au volume effectif.
    await t.engine.setState({ lastSetVolume: 20 });
    t.setState(null);
    await t.engine.getState().sync();
    expect(t.player.setVolume).toHaveBeenCalledWith('dev1', 50);
    expect(t.fade).not.toHaveBeenCalled();
  });

  it('a user pause does NOT trigger continuation', async () => {
    const t = await started();
    await t.engine.getState().togglePause();
    t.setState({ ...atEnd(t.last, 0, false), progressMs: 0 });
    await t.engine.getState().sync();
    t.setState(null);
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(1);
    expect(t.engine.getState().isPlaying).toBe(false);
  });

  it('an external pause mid-track does not trigger continuation', async () => {
    const t = await started();
    t.setState({ ...atEnd(t.first[1], 100000), isPlaying: false });
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(1);
  });

  it('⏭ on the last track plays a fresh list instead of doing nothing', async () => {
    const t = await started();
    t.setState(atEnd(t.last, 100000));
    await t.engine.getState().sync();
    expect(t.engine.getState().currentTrackUri).toBe(t.last);

    await t.engine.getState().next();
    expect(t.player.next).not.toHaveBeenCalled();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    const uris = t.player.play.mock.calls[1][0].uris;
    expect(uris[0]).not.toBe(t.last);
    expect(t.engine.getState().currentTrackUri).toBe(uris[0]);
    const entries = await t.repo.listEntries(t.a.id);
    expect(entries.find((e) => e.trackUri === t.last)?.skipCount).toBe(1);
  });

  it('⏭ after the predicted end of the list (unknown current track) still plays', async () => {
    const t = await started();
    await t.engine.setState({ currentTrackUri: null });
    await t.engine.getState().next();
    expect(t.player.play).toHaveBeenCalledTimes(2);
  });

  it('a superseded continuation sends nothing to the player', async () => {
    const t = await started();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const realList = t.repo.listEntries.bind(t.repo);
    t.repo.listEntries = jest.fn(async (id: string) => {
      if (id === t.a.id) await gate;
      return realList(id);
    });
    t.setState(null);
    const s = t.engine.getState().sync();
    await tick();
    await t.engine.getState().playAmbiance(t.b.id);
    release();
    await s;

    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.player.play.mock.calls[1][0].uris[0]).toContain(t.b.id);
    expect(t.engine.getState().currentAmbianceId).toBe(t.b.id);
  });

  it('a failed continuation is not retried by every sync', async () => {
    const t = await started();
    t.player.play.mockRejectedValue(new SpotifyError('Device not found', 404, 'no_device'));
    t.setState(null);
    await t.engine.getState().sync();
    expect(t.engine.getState().error).toBe('Aucun appareil Spotify actif');
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.engine.getState().error).toBe('Aucun appareil Spotify actif');
  });

  it('the stopped path has no fade-out', async () => {
    const t = await started();
    t.setState({ ...atEnd(t.last, 0, false), progressMs: 0 });
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.fade.mock.calls.filter(([, to]) => to === 0)).toEqual([]);
  });

  it('a last track shorter than twice the window is not cut early', async () => {
    const t = await started();
    const durationMs = CONTINUE_BEFORE_END_MS * 2 - 1000;
    t.setState({ ...atEnd(t.last, 3000), durationMs, progressMs: durationMs - 3000 });
    await t.engine.getState().sync();
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(1);
    // Il s'arrête : le chemin « arrêté » enchaîne.
    t.setState(null);
    await t.engine.getState().sync();
    expect(t.player.play).toHaveBeenCalledTimes(2);
  });

  it('a user tap during the near-end fade-out wins', async () => {
    const t = await started();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    t.fade.mockImplementationOnce(async (_from, _to, deps, o) => {
      await deps.setVolume(25);
      await gate;
      return o?.signal?.aborted ? 'aborted' : 'done';
    });
    t.setState(atEnd(t.last, 5000));
    const s = t.engine.getState().sync();
    await tick();
    expect(t.fade).toHaveBeenCalledTimes(1);
    t.setState(null);
    await t.engine.getState().playAmbiance(t.b.id);
    release();
    await s;

    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.player.play.mock.calls[1][0].uris[0]).toContain(t.b.id);
    expect(t.engine.getState().currentAmbianceId).toBe(t.b.id);
  });
});

describe('écran Grimoire', () => {
  it('annonce le changement d’ambiance du toucher à la fin du fondu, avec son origine', async () => {
    const t = await setup();
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    await s().playAmbiance(t.a.id);
    expect(s().transition).toBeNull();
    const seen: EngineState['transition'][] = [];
    t.engine.subscribe((x) => seen.push(x.transition));
    await s().playAmbiance(t.b.id, 'library');
    expect(seen).toContainEqual({ from: { id: t.a.id, origin: 'board' }, to: { id: t.b.id, origin: 'library' } });
    expect(s()).toMatchObject({ transition: null, currentAmbianceId: t.b.id, currentOrigin: 'library' });
  });

  it('un échec rend l’ambiance précédente', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.a.id);
    await t.engine.getState().playAmbiance(t.empty.id);
    expect(t.engine.getState()).toMatchObject({ transition: null, currentAmbianceId: t.a.id, error: 'Ambiance vide' });
  });

  it('choisir un appareil adopte son volume et ne le change pas', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1', 27);
    expect(t.engine.getState().master).toBe(27);
    expect(t.player.setVolume).not.toHaveBeenCalled();
    t.engine.getState().selectDevice('dev2', 0);
    expect(t.engine.getState().master).toBe(27);
  });

  it('changer d’appareil en pleine musique la déplace', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().playAmbiance(t.a.id);
    t.engine.getState().selectDevice('dev2');
    expect(t.player.transfer).toHaveBeenCalledWith('dev2');
  });

  it('n’adopte pas le volume d’un autre appareil', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(30);
    t.clock.now = ADOPT_SETTLE_MS + 1;
    t.setState({ ...playing(100), deviceId: 'pc' });
    await t.engine.getState().playAmbiance(t.a.id);
    expect(t.engine.getState().master).toBe(30);
  });

  it('le volume relatif s’applique à l’ambiance qui joue, pas aux autres', async () => {
    const t = await setup();
    t.engine.getState().selectDevice('dev1');
    await t.engine.getState().setMaster(50);
    await t.engine.getState().playAmbiance(t.a.id);
    await t.engine.getState().setOffset(t.b.id, 20);
    expect(t.engine.getState().lastSetVolume).toBe(50);
    await t.engine.getState().setOffset(t.a.id, -10);
    expect(t.engine.getState().lastSetVolume).toBe(40);
  });
});

describe('actions pendant un fondu ou un lancement', () => {
  const flush = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };

  /** A joue à 50 depuis longtemps ; le prochain fondu reste en suspens. */
  async function midFade() {
    const t = await setup({ offsetB: 0 });
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    await s().setMaster(50);
    await s().playAmbiance(t.a.id);
    t.clock.now = ADOPT_SETTLE_MS + 1;
    t.setState(playing(50));
    let finish = () => {};
    t.fade.mockImplementationOnce(async (_from, to, deps, o) => {
      await new Promise<void>((r) => (finish = r));
      if (o?.signal?.aborted) return 'aborted';
      await deps.setVolume(to);
      return 'done';
    });
    const launch = s().playAmbiance(t.b.id);
    await flush();
    t.log.length = 0;
    return { ...t, s, launch, finish: () => finish() };
  }

  /** Même situation, le son sortant du téléphone : Android fait le fondu sans rien dire. */
  async function midPhoneFade() {
    const t = await setup({ offsetB: 0 });
    const phone = {
      step: 15,
      stop: () => {},
      getState: () => ({ step: phone.step, max: 30, fixed: false, playing: true, bluetooth: null, names: ['Tel'] }),
      setStep: (n: number) => void (phone.step = n),
      fadeTo: async (n: number) => {
        phone.step = n;
        return true;
      },
      cancelFade: () => phone.stop(),
      nextTrack: () => {},
    };
    const device = { id: 'dev1', name: 'Tel', type: 'Smartphone', isActive: true, volumePercent: 100, supportsVolume: false };
    const wrapped = withPhoneVolume({ ...t.player, getDevices: async () => [device] }, phone);
    const engine = createEngine({ ...wrapped, repo: t.repo, rng: () => 0.5, now: () => t.clock.now, sleep: async () => {} });
    const s = () => engine.getState();
    s().selectDevice('dev1');
    await s().setMaster(50);
    await s().playAmbiance(t.a.id);
    t.clock.now = ADOPT_SETTLE_MS + 1;
    t.setState(playing(100));
    const { fadeTo } = phone;
    phone.fadeTo = () => {
      phone.fadeTo = fadeTo;
      phone.step = 8;
      return new Promise((r) => (phone.stop = () => r(false)));
    };
    void s().playAmbiance(t.b.id);
    await flush();
    expect(phone.step).toBe(8);
    return { ...t, s, phone };
  }

  it('téléphone : un fondu interrompu ne passe pas pour un réglage du volume', async () => {
    const t = await midPhoneFade();
    await t.s().playAmbiance(t.a.id);
    expect(t.s().master).toBe(50);
    expect(t.phone.step).toBe(15);
  });

  it('téléphone : la reprise rétablit le volume après une pause en plein fondu', async () => {
    const t = await midPhoneFade();
    await t.s().togglePause();
    await t.s().togglePause();
    expect(t.phone.step).toBe(15);
  });

  it('la pause arrête un lancement au lieu de relancer l’ancien morceau', async () => {
    const t = await setup();
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    const launch = s().playAmbiance(t.a.id);
    t.player.pause.mockRejectedValueOnce(new SpotifyError('Restriction violated', 403, 'forbidden'));
    await s().togglePause();
    await launch;
    expect(t.player.pause).toHaveBeenCalled();
    expect(t.player.resume).not.toHaveBeenCalled();
    expect(s()).toMatchObject({ isPlaying: false, transition: null, error: null });
  });

  it('un vrai refus de pause reste une erreur, et réessayer refait une pause', async () => {
    const t = await setup();
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    void s().playAmbiance(t.a.id);
    t.player.pause.mockRejectedValueOnce(new SpotifyError('x', 0, 'network'));
    await s().togglePause();
    expect(s().error).toBe('Connexion perdue');
    await s().retry();
    expect(t.player.pause).toHaveBeenCalledTimes(2);
    expect(t.player.resume).not.toHaveBeenCalled();
  });

  it('le volume général changé pendant un fondu s’applique à la fin, sans le couper', async () => {
    const t = await midFade();
    await t.s().setMaster(60);
    expect(t.log).toEqual([]);
    t.finish();
    await t.launch;
    expect(t.s()).toMatchObject({ master: 60, lastSetVolume: 60 });
  });

  it('changer d’appareil pendant un fondu y lance l’ambiance demandée', async () => {
    const t = await midFade();
    t.s().selectDevice('dev2', 40);
    t.finish();
    await flush();
    await flush();
    expect(t.player.transfer).not.toHaveBeenCalled();
    expect(t.player.play).toHaveBeenLastCalledWith(expect.objectContaining({ deviceId: 'dev2' }));
    expect(t.s()).toMatchObject({ currentAmbianceId: t.b.id, deviceId: 'dev2', lastSetVolume: 40 });
  });

  it('déplacer la musique vers un appareil à 0 remonte son volume', async () => {
    const t = await setup();
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    await s().setMaster(50);
    await s().playAmbiance(t.a.id);
    t.log.length = 0;
    s().selectDevice('dev2', 0);
    await flush();
    expect(t.log).toEqual(['transfer:dev2', 'vol:50']);
  });

  it('un volume relatif refusé peut être réessayé', async () => {
    const t = await setup();
    const s = () => t.engine.getState();
    s().selectDevice('dev1');
    await s().playAmbiance(t.a.id);
    t.player.setVolume.mockRejectedValueOnce(new SpotifyError('x', 0, 'network'));
    await s().setOffset(t.a.id, -10);
    expect(s().error).toBe('Connexion perdue');
    await s().retry();
    expect(s()).toMatchObject({ error: null, lastSetVolume: 40 });
  });
});

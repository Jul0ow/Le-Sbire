import { SpotifyError } from '../../spotify/client';
import { fade } from '../fader';

function makeDeps() {
  const volumes: number[] = [];
  const sleeps: number[] = [];
  return {
    volumes,
    sleeps,
    deps: {
      setVolume: async (p: number) => {
        volumes.push(p);
      },
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
    },
  };
}

describe('fade', () => {
  it('8 steps from 60 to 0 end exactly at 0', async () => {
    const { volumes, deps } = makeDeps();
    const result = await fade(60, 0, deps);
    expect(result).toBe('done');
    expect(volumes).toEqual([53, 45, 38, 30, 23, 15, 8, 0]);
  });

  it('waits durationMs/steps between steps', async () => {
    const { sleeps, deps } = makeDeps();
    await fade(0, 100, deps, { durationMs: 1000, steps: 4 });
    expect(sleeps).toEqual([250, 250, 250, 250]);
    const d = makeDeps();
    await fade(60, 0, d.deps);
    expect(d.sleeps).toEqual(Array(8).fill(156.25));
  });

  it('volume refused', async () => {
    let calls = 0;
    const deps = {
      setVolume: async () => {
        calls++;
        throw new SpotifyError('no volume', 403, 'volume_unsupported');
      },
      sleep: async () => {},
    };
    expect(await fade(60, 0, deps)).toBe('unsupported');
    expect(calls).toBe(1);
  });

  it('rethrows other errors', async () => {
    const deps = {
      setVolume: async () => {
        throw new SpotifyError('boom', 500, 'other');
      },
      sleep: async () => {},
    };
    await expect(fade(60, 0, deps)).rejects.toThrow('boom');
  });

  it('abort stops further steps', async () => {
    const ctrl = new AbortController();
    const volumes: number[] = [];
    const deps = {
      setVolume: async (p: number) => {
        volumes.push(p);
        if (volumes.length === 3) ctrl.abort();
      },
      sleep: async () => {},
    };
    expect(await fade(60, 0, deps, { signal: ctrl.signal })).toBe('aborted');
    expect(volumes).toEqual([53, 45, 38]);
  });

  it('already aborted makes no calls', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const { volumes, deps } = makeDeps();
    expect(await fade(60, 0, deps, { signal: ctrl.signal })).toBe('aborted');
    expect(volumes).toEqual([]);
  });

  it('from === to makes no call and does not wait', async () => {
    const { volumes, sleeps, deps } = makeDeps();
    expect(await fade(0, 0, deps)).toBe('done');
    expect(await fade(40, 40, deps)).toBe('done');
    expect(volumes).toEqual([]);
    expect(sleeps).toEqual([]);
  });

  it('abort during a sleep stops before setting volume', async () => {
    const ctrl = new AbortController();
    const volumes: number[] = [];
    const deps = {
      setVolume: async (p: number) => {
        volumes.push(p);
      },
      sleep: async () => {
        if (volumes.length === 2) ctrl.abort();
      },
    };
    expect(await fade(60, 0, deps, { signal: ctrl.signal })).toBe('aborted');
    expect(volumes).toEqual([53, 45]);
  });

  it('appareil lent : paliers sautés, durée tenue, valeur finale atteinte', async () => {
    let clock = 0;
    const volumes: number[] = [];
    const deps = {
      now: () => clock,
      sleep: async (ms: number) => void (clock += ms),
      setVolume: async (p: number) => {
        clock += 400;
        volumes.push(p);
      },
    };
    expect(await fade(60, 0, deps)).toBe('done');
    expect(volumes.length).toBeLessThan(8);
    expect(volumes.at(-1)).toBe(0);
    expect(clock).toBeLessThan(1250 + 2 * 400);
  });
});

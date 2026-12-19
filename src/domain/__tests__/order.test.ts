import { orderTracks, trackWeight } from '../order';
import type { TrackEntry } from '../types';

export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function entry(uri: string, over: Partial<TrackEntry> = {}): TrackEntry {
  return {
    ambianceId: 'a1',
    trackUri: uri,
    name: uri,
    artist: 'x',
    durationMs: 1000,
    status: 'kept',
    rating: null,
    skipCount: 0,
    ...over,
  };
}

describe('orderTracks', () => {
  it('excludes discarded entries', () => {
    const out = orderTracks(
      [entry('a'), entry('b', { status: 'discarded' }), entry('c')],
      [],
      mulberry32(1),
    );
    expect(out.sort()).toEqual(['a', 'c']);
  });

  it('perfect weighs 3, ok/null weigh 1, skips divide weight', () => {
    expect(trackWeight(entry('a', { rating: 'perfect' }))).toBe(3);
    expect(trackWeight(entry('a', { rating: 'perfect', skipCount: 1 }))).toBe(1.5);
    expect(trackWeight(entry('a', { rating: null, skipCount: 1 }))).toBe(0.5);
    expect(trackWeight(entry('a', { rating: 'ok' }))).toBe(1);
  });

  it('recent tracks go last', () => {
    const entries = ['a', 'b', 'c', 'd'].map((u) => entry(u));
    const out = orderTracks(entries, ['b', 'd'], mulberry32(7));
    expect(out.slice(2)).toEqual(['b', 'd']);
    expect(out.slice(0, 2).sort()).toEqual(['a', 'c']);
  });

  it('perfect tracks come first more often', () => {
    const rng = mulberry32(42);
    const entries = [entry('p', { rating: 'perfect' }), entry('o', { rating: 'ok' })];
    let first = 0;
    for (let i = 0; i < 2000; i++) {
      if (orderTracks(entries, [], rng)[0] === 'p') first++;
    }
    expect(first / 2000).toBeGreaterThan(0.7);
  });

  it('returns [] when no kept entries', () => {
    expect(orderTracks([], [], mulberry32(1))).toEqual([]);
    expect(orderTracks([entry('a', { status: 'discarded' })], [], mulberry32(1))).toEqual([]);
  });

  it('truncates to max', () => {
    const entries = Array.from({ length: 60 }, (_, i) => entry(`t${i}`));
    expect(orderTracks(entries, [], mulberry32(1))).toHaveLength(50);
    expect(orderTracks(entries, [], mulberry32(1), 5)).toHaveLength(5);
  });
});

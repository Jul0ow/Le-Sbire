import { createStore, type StoreApi } from 'zustand/vanilla';
import type { LibraryRepo } from '../data/repo';
import type { TrackSummary } from '../spotify/catalog';

export const MAX_PINNED = 9;

export type TriageState = {
  queue: TrackSummary[];
  index: number;
  targetAmbianceId: string | null;
  pinned: string[];
  load(tracks: TrackSummary[], targetAmbianceId?: string): Promise<void>;
  enqueue(tracks: TrackSummary[]): void;
  assign(ambianceIds: string[]): Promise<void>;
  discard(): Promise<void>;
  skip(): void;
  setPinned(ids: string[]): void;
  pin(id: string): void;
  unpin(id: string): void;
};

export type TriageStore = StoreApi<TriageState>;

const isPlayable = (t: TrackSummary) => t.uri.startsWith('spotify:track:');

function cleanTracks(tracks: TrackSummary[]): TrackSummary[] {
  const seen = new Set<string>();
  return tracks.filter((t) => {
    if (!isPlayable(t) || seen.has(t.uri)) return false;
    seen.add(t.uri);
    return true;
  });
}

export function createTriageStore(repo: LibraryRepo): TriageStore {
  return createStore<TriageState>((set, get) => ({
    queue: [],
    index: 0,
    targetAmbianceId: null,
    pinned: [],

    async load(tracks, targetAmbianceId) {
      let list = cleanTracks(tracks);
      if (targetAmbianceId) {
        const done = new Set((await repo.listEntries(targetAmbianceId)).map((e) => e.trackUri));
        list = list.filter((t) => !done.has(t.uri));
      }
      set({ queue: list, index: 0, targetAmbianceId: targetAmbianceId ?? null });
    },

    enqueue(tracks) {
      const { queue } = get();
      const have = new Set(queue.map((t) => t.uri));
      const added = cleanTracks(tracks).filter((t) => !have.has(t.uri));
      if (added.length) set({ queue: [...queue, ...added] });
    },

    async assign(ambianceIds) {
      const { queue, index } = get();
      const track = queue[index];
      if (!track) return;
      for (const ambianceId of ambianceIds) {
        await repo.upsertEntry({
          ambianceId,
          trackUri: track.uri,
          name: track.name,
          artist: track.artist,
          durationMs: track.durationMs,
          status: 'kept',
          rating: null,
        });
      }
      set((s) => (s.index === index ? { index: index + 1 } : s));
    },

    async discard() {
      const { queue, index, targetAmbianceId } = get();
      const track = queue[index];
      if (!track) return;
      if (targetAmbianceId) {
        await repo.upsertEntry({
          ambianceId: targetAmbianceId,
          trackUri: track.uri,
          name: track.name,
          artist: track.artist,
          durationMs: track.durationMs,
          status: 'discarded',
          rating: null,
        });
      }
      set((s) => (s.index === index ? { index: index + 1 } : s));
    },

    skip() {
      set((s) => (s.index < s.queue.length ? { index: s.index + 1 } : s));
    },

    setPinned(ids) {
      set({ pinned: [...new Set(ids)].slice(0, MAX_PINNED) });
    },
    pin(id) {
      const { pinned } = get();
      if (pinned.includes(id) || pinned.length >= MAX_PINNED) return;
      set({ pinned: [...pinned, id] });
    },
    unpin(id) {
      set((s) => ({ pinned: s.pinned.filter((p) => p !== id) }));
    },
  }));
}

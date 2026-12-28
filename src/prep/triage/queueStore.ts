import type { QueryClient } from '@tanstack/react-query';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { keys, withEntry, withoutEntry } from '@/data/queries';
import { GoneError, type LibraryRepo } from '@/data/repo';
import type { QueueItem, QueueState, TrackEntry } from '@/domain/types';
import type { TrackSummary } from '@/spotify/catalog';

/** De quoi défaire un geste. */
type Step = {
  item: QueueItem;
  entries: { ambianceId: string; before: TrackEntry | null }[];
  fresh: string[];
  last: string | null;
};

export type QueueStoreState = {
  /** Tout ce qui a été envoyé au tri, par ordre d'arrivée. */
  items: QueueItem[];
  loaded: boolean;
  loadError: unknown;
  /** Une écriture n'est pas passée : elle attend `retry`, et les suivantes derrière elle. */
  unsaved: boolean;
  /** Ambiances où l'on vient de ranger le morceau en cours sans le quitter. */
  fresh: string[];
  /** Dernier geste, en clair ; null quand il n'y a rien à annuler. */
  last: string | null;
  history: Step[];

  load(): Promise<void>;
  /** Envoie des morceaux au tri ; rend de quoi annuler. */
  send(tracks: TrackSummary[]): () => void;
  /** Range le morceau en cours et passe au suivant. */
  file(ambianceId: string, name: string): void;
  /** Range sans quitter le morceau ; une deuxième fois défait ce rangement. */
  fileAndStay(ambianceId: string, name: string): void;
  skip(): void;
  discard(): void;
  undo(): void;
  /** Un tri avec les seuls morceaux passés ; les autres attendent à côté. */
  sortSkipped(): void;
  /** Reprend ceux qui attendaient à côté. */
  resumeAside(): void;
  /** Change l'état d'un morceau hors du tri (À revoir). */
  setState(uri: string, state: QueueState): void;
  retry(): void;
};

export type QueueStore = StoreApi<QueueStoreState>;

const isTrack = (t: TrackSummary) => t.uri.startsWith('spotify:track:');

/** Morceaux du tri en cours, traités ou non. */
export const runOf = (items: QueueItem[]) => items.filter((q) => q.inRun);
export const currentOf = (items: QueueItem[]) => items.find((q) => q.inRun && q.state === 'waiting');
/** En attente, mais mis de côté pendant un tri des morceaux passés. */
export const asideOf = (items: QueueItem[]) => items.filter((q) => !q.inRun && q.state === 'waiting');
export const skippedOf = (items: QueueItem[]) => items.filter((q) => q.state === 'skipped');

/** Ferme le tri fini : les morceaux rangés quittent la file, les autres gardent leur état. */
const closeRun = (items: QueueItem[]) =>
  items.filter((q) => !(q.inRun && q.state === 'filed')).map((q) => (q.inRun ? { ...q, inRun: false } : q));

/**
 * File de tri. Chaque geste s'affiche tout de suite ; les écritures suivent, une par une et dans l'ordre.
 */
export function createQueueStore(repo: LibraryRepo, qc: QueryClient, now = () => new Date().toISOString()): QueueStore {
  const jobs: (() => Promise<void>)[] = [];
  let working = false;
  /** Des rangements ont été écrits depuis la dernière relecture. */
  let filed = false;

  return createStore<QueueStoreState>((set, get) => {
    async function work() {
      if (working) return;
      working = true;
      while (jobs.length) {
        try {
          await jobs[0]();
          jobs.shift();
        } catch {
          set({ unsaved: true });
          break;
        }
      }
      working = false;
      // Une relecture partie pendant les écritures a pu rendre l'ancienne liste.
      if (!jobs.length && filed) {
        filed = false;
        void qc.invalidateQueries({ queryKey: keys.allEntries });
      }
    }

    const write = (job: () => Promise<void>) => {
      jobs.push(job);
      if (!get().unsaved) void work();
    };

    /** Affiche la nouvelle liste et n'écrit que ce qui a changé. */
    function commit(items: QueueItem[]) {
      const before = new Map(get().items.map((q) => [q.uri, q]));
      const changed = items.filter((q) => before.get(q.uri) !== q);
      const kept = new Set(items.map((q) => q.uri));
      const removed = [...before.keys()].filter((uri) => !kept.has(uri));
      set({ items });
      if (removed.length) write(() => repo.removeFromQueue(removed));
      if (changed.length) write(() => repo.saveQueue(changed));
    }

    const replace = (item: QueueItem) => get().items.map((q) => (q.uri === item.uri ? item : q));

    const entryOf = (ambianceId: string, uri: string) =>
      qc
        .getQueryData<TrackEntry[]>(keys.allEntries)
        ?.find((e) => e.ambianceId === ambianceId && e.trackUri === uri) ?? null;

    /** Change la liste affichée ; une relecture en cours ne doit pas ramener l'ancienne. */
    function showEntries(change: (list: TrackEntry[]) => TrackEntry[]) {
      filed = true;
      if (!qc.getQueryData(keys.allEntries)) return;
      void qc.cancelQueries({ queryKey: keys.allEntries });
      qc.setQueryData<TrackEntry[]>(keys.allEntries, (list) => list && change(list));
    }

    function putEntry(entry: TrackEntry) {
      const { skipCount, ...rest } = entry;
      // Le téléphone compte les morceaux zappés de son côté : on n'écrit ce nombre que pour une ligne à recréer.
      const sent = entryOf(entry.ambianceId, entry.trackUri) ? rest : { ...rest, skipCount };
      showEntries((list) => withEntry(list, entry));
      write(async () => {
        try {
          await repo.upsertEntry(sent);
        } catch (e) {
          if (!(e instanceof GoneError)) throw e;
          lose(entry);
        }
      });
    }
    function dropEntry(ambianceId: string, trackUri: string) {
      showEntries((list) => withoutEntry(list, { ambianceId, trackUri }));
      write(() => repo.removeEntry(ambianceId, trackUri));
    }

    /** L'ambiance a été supprimée ailleurs : le morceau, rangé nulle part, part dans À revoir. */
    function lose({ ambianceId, trackUri }: TrackEntry) {
      showEntries((list) => withoutEntry(list, { ambianceId, trackUri }));
      [keys.ambiances, keys.pins].forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
      const kept = qc.getQueryData<TrackEntry[]>(keys.allEntries)?.some((e) => e.trackUri === trackUri && e.status === 'kept');
      if (!kept) commit(get().items.map((q) => (q.uri === trackUri && q.state === 'filed' ? { ...q, state: 'skipped' } : q)));
    }
    const restore = (uri: string, s: Step['entries'][number]) =>
      s.before ? putEntry(s.before) : dropEntry(s.ambianceId, uri);

    /** Range `item` et rend ce qu'il y avait avant. */
    function place(item: QueueItem, ambianceId: string): Step['entries'][number] {
      const before = entryOf(ambianceId, item.uri);
      putEntry({
        ambianceId,
        trackUri: item.uri,
        name: item.name,
        artist: item.artist,
        durationMs: item.durationMs,
        status: 'kept',
        rating: before?.rating ?? null,
        skipCount: before?.skipCount ?? 0,
      });
      return { ambianceId, before };
    }

    const remember = (item: QueueItem, entries: Step['entries'], last: string) =>
      set((s) => ({ history: [...s.history, { item, entries, fresh: s.fresh, last: s.last }], last }));

    /** Traite le morceau en cours et avance. */
    function handle(state: QueueState, last: string, entries: Step['entries'] = []) {
      const item = currentOf(get().items);
      if (!item) return;
      remember(item, entries, last);
      set({ fresh: [] });
      commit(replace({ ...item, state, handledAt: now(), skips: item.skips + (state === 'skipped' ? 1 : 0) }));
    }

    const isIn = (ambianceId: string, uri: string) => entryOf(ambianceId, uri)?.status === 'kept';

    return {
      items: [],
      loaded: false,
      loadError: null,
      unsaved: false,
      fresh: [],
      last: null,
      history: [],

      async load() {
        // Des gestes pas encore écrits : la liste affichée est plus juste que la base.
        if (jobs.length) return;
        try {
          const items = await repo.listQueue();
          if (!jobs.length) set({ items, loaded: true, loadError: null });
        } catch (loadError) {
          set({ loadError });
        }
      },

      send(tracks) {
        const start = get().items;
        const waiting = new Set(start.filter((q) => q.state === 'waiting').map((q) => q.uri));
        const added = new Map<string, TrackSummary>();
        for (const t of tracks) if (isTrack(t) && !waiting.has(t.uri) && !added.has(t.uri)) added.set(t.uri, t);
        if (!added.size) return () => {};
        // Le tri précédent est fini : celui-ci repart de 1, avec ceux qui attendaient à côté.
        const over = !currentOf(start);
        const base = over ? closeRun(start).map((q) => (q.state === 'waiting' ? { ...q, inRun: true } : q)) : start;
        if (over) set({ history: [], last: null, fresh: [] });
        const before = new Map(base.map((q) => [q.uri, q]));
        let rank = base.reduce((max, q) => Math.max(max, q.rank), 0);
        const fresh: QueueItem[] = [...added.values()].map((t) => ({
          uri: t.uri,
          name: t.name,
          artist: t.artist,
          durationMs: t.durationMs,
          imageUrl: t.imageUrl,
          rank: ++rank,
          state: 'waiting',
          inRun: true,
          skips: before.get(t.uri)?.skips ?? 0,
          handledAt: null,
        }));
        commit([...base.filter((q) => !added.has(q.uri)), ...fresh]);
        return () => {
          // Ce qui a déjà été trié entre-temps reste trié.
          const back = new Set(get().items.filter((q) => added.has(q.uri) && q.state === 'waiting').map((q) => q.uri));
          const old = [...back].flatMap((uri) => before.get(uri) ?? []);
          commit([...get().items.filter((q) => !back.has(q.uri)), ...old].sort((a, b) => a.rank - b.rank));
        };
      },

      file(ambianceId, name) {
        const item = currentOf(get().items);
        if (!item || isIn(ambianceId, item.uri)) return;
        handle('filed', `Rangé dans ${name}`, [place(item, ambianceId)]);
      },

      fileAndStay(ambianceId, name) {
        const item = currentOf(get().items);
        if (!item) return;
        const { fresh } = get();
        if (!fresh.includes(ambianceId)) {
          if (isIn(ambianceId, item.uri)) return;
          remember(item, [place(item, ambianceId)], `Rangé aussi dans ${name}`);
          set({ fresh: [...fresh, ambianceId] });
          return;
        }
        const steps = [...get().history].reverse().filter((h) => h.item.uri === item.uri);
        const mine = steps.flatMap((h) => h.entries).find((e) => e.ambianceId === ambianceId);
        remember(item, [{ ambianceId, before: entryOf(ambianceId, item.uri) }], `Retiré de ${name}`);
        restore(item.uri, { ambianceId, before: mine?.before ?? null });
        set({ fresh: fresh.filter((id) => id !== ambianceId) });
      },

      skip() {
        const n = get().fresh.length;
        if (n) handle('filed', `Rangé dans ${n} ${n > 1 ? 'ambiances' : 'ambiance'}`);
        else handle('skipped', 'Morceau passé');
      },

      discard() {
        // Il vient d'être rangé quelque part : l'écarter n'aurait pas de sens.
        if (!get().fresh.length) handle('discarded', 'Morceau écarté');
      },

      undo() {
        const { history } = get();
        const step = history[history.length - 1];
        if (!step) return;
        [...step.entries].reverse().forEach((e) => restore(step.item.uri, e));
        commit(replace(step.item));
        set({ history: history.slice(0, -1), fresh: step.fresh, last: step.last });
      },

      sortSkipped() {
        set({ history: [], last: null, fresh: [] });
        commit(
          closeRun(get().items).map((q) =>
            q.state === 'skipped' ? { ...q, state: 'waiting', inRun: true, handledAt: null } : q,
          ),
        );
      },

      resumeAside() {
        set({ history: [], last: null, fresh: [] });
        commit(closeRun(get().items).map((q) => (q.state === 'waiting' ? { ...q, inRun: true } : q)));
      },

      setState(uri, state) {
        const item = get().items.find((q) => q.uri === uri);
        if (item) commit(replace({ ...item, state }));
      },

      retry() {
        set({ unsaved: false });
        void work();
      },
    };
  });
}

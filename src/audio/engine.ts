import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { LibraryRepo } from '../data/repo';
import { orderTracks } from '../domain/order';
import { effectiveVolume } from '../domain/volume';
import { SpotifyError } from '../spotify/client';
import { describeSpotifyError } from '../spotify/errors';
import * as spotifyPlayer from '../spotify/player';
import { fade as realFade } from './fader';

export type EnginePlayer = Pick<
  typeof spotifyPlayer,
  'getState' | 'play' | 'pause' | 'resume' | 'next' | 'setVolume'
>;

export type EngineDeps = {
  player: EnginePlayer;
  repo: LibraryRepo;
  fade: typeof realFade;
  rng: () => number;
  now: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export type EngineState = {
  deviceId: string | null;
  master: number;
  currentAmbianceId: string | null;
  currentTrackUri: string | null;
  isPlaying: boolean;
  volumeSupported: boolean;
  error: string | null;
  lastSetVolume: number | null;
  selectDevice(id: string): void;
  setMaster(v: number): Promise<void>;
  playAmbiance(id: string): Promise<void>;
  next(): Promise<void>;
  togglePause(): Promise<void>;
  sync(): Promise<void>;
  retry(): Promise<void>;
};

export type EngineStore = StoreApi<EngineState>;

export const DEFAULT_MASTER = 50;
const RECENT_MAX = 5;
/** Écart toléré entre le volume lu et le dernier volume envoyé (arrondis Spotify). */
const EXTERNAL_VOLUME_TOLERANCE = 2;
/**
 * Délai après notre dernier setVolume avant d'adopter un volume externe :
 * `/me/player` renvoie souvent un palier de fondu antérieur pendant quelques
 * centaines de ms, ce qui ferait baisser `master` à tort.
 */
export const ADOPT_SETTLE_MS = 3000;

const NO_DEVICE = 'Aucun appareil Spotify actif';
const EMPTY_AMBIANCE = 'Ambiance vide';

/** Erreur du moteur dont le message est déjà destiné à l'UI. */
class EngineError extends Error {}

const clampPercent = (v: number) => Math.min(100, Math.max(0, v));
const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Ctx = { signal: AbortSignal; stale(): boolean };

/**
 * Moteur de séance. Chaque action utilisateur (playAmbiance, next, togglePause)
 * prend un jeton croissant et annule la précédente (AbortController passé au
 * fondu). Après chaque `await`, une action dont le jeton est périmé s'arrête
 * sans autre appel au lecteur : la dernière action gagne.
 */
export function createEngine(deps: EngineDeps): EngineStore {
  const { player, repo, rng } = deps;
  const sleep = deps.sleep ?? realSleep;

  let token = 0;
  let controller: AbortController | null = null;
  let activeToken: number | null = null;
  let lastFailed: (() => Promise<void>) | null = null;
  let errorFromSync = false;
  let ambiances: Map<string, number> | null = null;
  let currentOffset = 0;
  let lastSetAt: number | null = null;
  let currentUris: string[] = [];
  const recentUris = new Map<string, string[]>();

  const store = createStore<EngineState>()((set, get) => {
    function pushRecent(ambianceId: string, uri: string) {
      const list = (recentUris.get(ambianceId) ?? []).filter((u) => u !== uri);
      list.push(uri);
      recentUris.set(ambianceId, list.slice(-RECENT_MAX));
    }

    async function offsetOf(ambianceId: string): Promise<number> {
      if (!ambiances?.has(ambianceId)) {
        const list = await repo.listAmbiances();
        ambiances = new Map(list.map((a) => [a.id, a.volumeOffset]));
      }
      return ambiances.get(ambianceId) ?? 0;
    }

    function requireDevice(): string {
      const { deviceId } = get();
      if (!deviceId) throw new EngineError(NO_DEVICE);
      return deviceId;
    }

    async function setVol(deviceId: string, percent: number) {
      const v = Math.round(clampPercent(percent));
      await player.setVolume(deviceId, v);
      lastSetAt = deps.now();
      set({ lastSetVolume: v });
    }

    /** setVolume hors fondu ; un appareil sans contrôle du volume coupe les fondus pour la séance. */
    async function trySetVolume(deviceId: string, percent: number) {
      try {
        await setVol(deviceId, percent);
      } catch (e) {
        if (e instanceof SpotifyError && e.kind === 'volume_unsupported') {
          set({ volumeSupported: false });
          return;
        }
        throw e;
      }
    }

    async function doFade(deviceId: string, from: number, to: number, signal: AbortSignal) {
      const result = await deps.fade(
        from,
        to,
        { setVolume: (p) => setVol(deviceId, p), sleep },
        { signal },
      );
      if (result === 'unsupported') set({ volumeSupported: false });
      return result;
    }

    function toMessage(e: unknown): string {
      return e instanceof EngineError ? e.message : describeSpotifyError(e);
    }

    /** Lance une action utilisateur : annule la précédente, efface l'erreur, capture l'échec. */
    async function run(retryWith: () => Promise<void>, body: (ctx: Ctx) => Promise<void>) {
      const t = ++token;
      controller?.abort();
      const ctl = new AbortController();
      controller = ctl;
      activeToken = t;
      lastFailed = null;
      errorFromSync = false;
      set({ error: null });
      const stale = () => t !== token;
      try {
        await body({ signal: ctl.signal, stale });
      } catch (e) {
        if (!stale()) {
          lastFailed = retryWith;
          set({ error: toMessage(e) });
        }
      } finally {
        if (activeToken === t) activeToken = null;
      }
    }

    const playAmbiance = (id: string): Promise<void> =>
      run(
        () => playAmbiance(id),
        async ({ signal, stale }) => {
          const deviceId = requireDevice();
          const [entries, offset] = await Promise.all([repo.listEntries(id), offsetOf(id)]);
          if (stale()) return;
          const uris = orderTracks(entries, recentUris.get(id) ?? [], rng);
          if (uris.length === 0) throw new EngineError(EMPTY_AMBIANCE);

          const playback = await player.getState();
          if (stale()) return;

          // Volume changé hors de l'app (bouton physique, autre client) : on l'adopte.
          const { lastSetVolume } = get();
          const external = playback?.volumePercent ?? null;
          if (
            external !== null &&
            lastSetVolume !== null &&
            (lastSetAt === null || deps.now() - lastSetAt > ADOPT_SETTLE_MS) &&
            Math.abs(external - lastSetVolume) > EXTERNAL_VOLUME_TOLERANCE
          ) {
            set({ master: clampPercent(external - currentOffset) });
          }

          let silent = false;
          if (playback?.isPlaying && get().volumeSupported) {
            const from = external ?? get().lastSetVolume ?? effectiveVolume(get().master, currentOffset);
            silent = (await doFade(deviceId, from, 0, signal)) === 'done';
            if (stale()) return;
          }
          if (!silent && get().volumeSupported) {
            await trySetVolume(deviceId, 0);
            if (stale()) return;
          }

          await player.play({ deviceId, uris });
          if (stale()) return;
          currentOffset = offset;
          currentUris = uris;
          pushRecent(id, uris[0]);
          set({ currentAmbianceId: id, currentTrackUri: uris[0], isPlaying: true });

          if (get().volumeSupported) {
            await doFade(deviceId, 0, effectiveVolume(get().master, offset), signal);
          }
        },
      );

    const next = async (): Promise<void> => {
      if (!get().currentAmbianceId || !get().currentTrackUri) return;
      return run(next, async ({ signal, stale }) => {
        const deviceId = requireDevice();
        const ambianceId = get().currentAmbianceId;
        const uri = get().currentTrackUri;
        if (!ambianceId || !uri) return;

        // Apprentissage par skip : un échec ne doit jamais bloquer la musique.
        Promise.resolve()
          .then(() => repo.recordSkip(ambianceId, uri))
          .catch(() => {});

        const target = effectiveVolume(get().master, currentOffset);
        if (get().volumeSupported) {
          await doFade(deviceId, get().lastSetVolume ?? target, 0, signal);
          if (stale()) return;
        }

        await player.next(deviceId);
        if (stale()) return;
        // Prédiction ; sync() corrige avec l'état réel.
        const idx = currentUris.indexOf(uri);
        const nextUri = idx >= 0 ? (currentUris[idx + 1] ?? null) : null;
        if (nextUri) pushRecent(ambianceId, nextUri);
        set({ currentTrackUri: nextUri, isPlaying: true });

        if (get().volumeSupported) {
          await doFade(deviceId, 0, target, signal);
        }
      });
    };

    const togglePause = (): Promise<void> =>
      run(togglePause, async ({ stale }) => {
        const deviceId = requireDevice();
        if (get().isPlaying) {
          await player.pause(deviceId);
          if (stale()) return;
          set({ isPlaying: false });
          return;
        }
        await player.resume(deviceId);
        if (stale()) return;
        set({ isPlaying: true });
        // Une pause pendant un fondu a pu laisser un volume intermédiaire.
        const target = effectiveVolume(get().master, currentOffset);
        if (get().volumeSupported && get().currentAmbianceId && get().lastSetVolume !== target) {
          await trySetVolume(deviceId, target);
        }
      });

    const setMaster = async (v: number): Promise<void> => {
      const master = clampPercent(v);
      lastFailed = null;
      errorFromSync = false;
      set({ master, error: null });
      const { deviceId, volumeSupported } = get();
      if (!deviceId || !volumeSupported) return;
      try {
        await trySetVolume(deviceId, effectiveVolume(master, currentOffset));
      } catch (e) {
        lastFailed = () => setMaster(v);
        set({ error: toMessage(e) });
      }
    };

    const sync = async (): Promise<void> => {
      if (!get().deviceId || activeToken !== null) return;
      const t = token;
      let playback: spotifyPlayer.PlaybackState | null;
      try {
        playback = await player.getState();
      } catch (e) {
        if (t === token && activeToken === null) {
          errorFromSync = true;
          set({ error: toMessage(e) });
        }
        return;
      }
      if (t !== token || activeToken !== null) return;
      if (errorFromSync) {
        errorFromSync = false;
        set({ error: null });
      }
      if (!playback) {
        set({ isPlaying: false });
        return;
      }
      const { currentAmbianceId, currentTrackUri } = get();
      const uri = playback.trackUri;
      if (uri && uri !== currentTrackUri && currentAmbianceId && currentUris.includes(uri)) {
        pushRecent(currentAmbianceId, uri);
      }
      set({ currentTrackUri: uri, isPlaying: playback.isPlaying });
    };

    const retry = async (): Promise<void> => {
      const action = lastFailed;
      lastFailed = null;
      set({ error: null });
      if (action) await action();
    };

    return {
      deviceId: null,
      master: DEFAULT_MASTER,
      currentAmbianceId: null,
      currentTrackUri: null,
      isPlaying: false,
      volumeSupported: true,
      error: null,
      lastSetVolume: null,
      selectDevice(id: string) {
        if (id === get().deviceId) return;
        // Nouvel appareil : capacités de volume et dernier volume envoyé inconnus.
        set({ deviceId: id, volumeSupported: true, lastSetVolume: null });
      },
      setMaster,
      playAmbiance,
      next,
      togglePause,
      sync,
      retry,
    };
  });

  return store;
}

let defaultEngine: EngineStore | null = null;

/**
 * Instance de l'app, branchée sur Spotify et Supabase. Supabase est chargé
 * paresseusement : importer le moteur (tests) ne crée pas de client.
 */
export function getEngine(): EngineStore {
  if (defaultEngine) return defaultEngine;
  const { supabase } = require('../data/supabase') as typeof import('../data/supabase');
  const { createSupabaseRepo } = require('../data/supabaseRepo') as typeof import('../data/supabaseRepo');
  return (defaultEngine = createEngine({
    player: spotifyPlayer,
    repo: createSupabaseRepo(supabase),
    fade: realFade,
    rng: Math.random,
    now: Date.now,
  }));
}

const EngineContext = createContext<EngineStore | null>(null);

/** Injecte un moteur (tests) ; sans fournisseur, l'app utilise getEngine(). */
export function EngineProvider({ engine, children }: { engine: EngineStore; children: ReactNode }) {
  return createElement(EngineContext.Provider, { value: engine }, children);
}

export function useEngine<T>(selector: (s: EngineState) => T): T {
  return useStore(useContext(EngineContext) ?? getEngine(), selector);
}

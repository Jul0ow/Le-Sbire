import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { LibraryRepo } from '../data/repo';
import { orderTracks } from '../domain/order';
import { effectiveVolume } from '../domain/volume';
import { SpotifyError } from '../spotify/client';
import { describeSpotifyError } from '../spotify/errors';
import * as spotifyPlayer from '../spotify/player';
import { FADE_MS, type fade as realFade } from './fader';
import { withPhoneVolume } from './phoneControl';

export { FADE_MS };

export type EnginePlayer = Pick<
  typeof spotifyPlayer,
  'getDevices' | 'getState' | 'play' | 'pause' | 'resume' | 'next' | 'setVolume' | 'transfer'
>;

export type EngineDeps = {
  player: EnginePlayer;
  repo: LibraryRepo;
  fade: typeof realFade;
  rng: () => number;
  now: () => number;
  sleep?: (ms: number) => Promise<void>;
};

/** D'où une ambiance a été lancée : seul le tableau allume une tuile. */
export type Origin = 'board' | 'library';
export type Launch = { id: string; origin: Origin };

export type EngineState = {
  deviceId: string | null;
  master: number;
  currentAmbianceId: string | null;
  currentOrigin: Origin;
  /** Changement d'ambiance en cours, du toucher à la fin du fondu. */
  transition: { from: Launch | null; to: Launch } | null;
  currentTrackUri: string | null;
  isPlaying: boolean;
  volumeSupported: boolean;
  error: string | null;
  lastSetVolume: number | null;
  /** `volume` : volume réel de l'appareil, adopté comme volume général pour ne pas le faire sauter. */
  selectDevice(id: string, volume?: number | null): void;
  setMaster(v: number): Promise<void>;
  playAmbiance(id: string, origin?: Origin): Promise<void>;
  /** Toucher sa tuile allume une ambiance venue de la bibliothèque. */
  light(): void;
  /** Volume relatif réglé pendant la séance : s'entend tout de suite si l'ambiance joue. */
  setOffset(id: string, offset: number): Promise<void>;
  listDevices(): Promise<spotifyPlayer.Device[]>;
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
/** Cadence de sync() sur l'écran de jeu. */
export const SYNC_MS = 5000;
/**
 * Enchaînement : quand le dernier morceau de la liste envoyée à Spotify a moins
 * de ce délai restant, le moteur passe en fondu à une liste fraîche de la même
 * ambiance. Assez pour qu'un sync tombe dans la fenêtre et que le fondu sortant
 * se termine avant la fin du morceau, sans en couper davantage.
 */
export const CONTINUE_BEFORE_END_MS = SYNC_MS + FADE_MS + 2000;
/** Lecture arrêtée « en fin de morceau » : progression à 0 ou à moins d'1 s de la fin. */
const STOPPED_AT_END_MS = 1000;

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
  /** Action qui a commencé un fondu : jusqu'à sa fin, elle seule règle le volume. */
  let fadingToken: number | null = null;
  let lastFailed: (() => Promise<void>) | null = null;
  let errorFromSync = false;
  let currentOffset = 0;
  /** Pause demandée par l'utilisateur : l'arrêt n'est pas une fin de liste à enchaîner. */
  let userPaused = false;
  /** Un enchaînement automatique a échoué : sync ne le retente pas (Réessayer le fait). */
  let continuationBlocked = false;
  let lastSetAt: number | null = null;
  let currentUris: string[] = [];
  const recentUris = new Map<string, string[]>();

  const store = createStore<EngineState>()((set, get) => {
    function pushRecent(ambianceId: string, uri: string) {
      const list = (recentUris.get(ambianceId) ?? []).filter((u) => u !== uri);
      list.push(uri);
      recentUris.set(ambianceId, list.slice(-RECENT_MAX));
    }

    /** Relu à chaque lancement : un réglage modifié sur le PC en cours de séance s'applique. */
    async function offsetOf(ambianceId: string): Promise<number> {
      const list = await repo.listAmbiances();
      return list.find((a) => a.id === ambianceId)?.volumeOffset ?? 0;
    }

    /** Liste fraîche pondérée (récents en fin) et décalage de volume de l'ambiance. */
    async function freshList(ambianceId: string): Promise<[string[], number]> {
      const [entries, offset] = await Promise.all([repo.listEntries(ambianceId), offsetOf(ambianceId)]);
      return [orderTracks(entries, recentUris.get(ambianceId) ?? [], rng), offset];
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
      if (from === to) return 'done';
      fadingToken = token;
      // Le téléphone ne dit pas où en est son fondu : interrompu, le volume est inconnu.
      set({ lastSetVolume: null });
      const result = await deps.fade(
        from,
        to,
        { setVolume: (p) => setVol(deviceId, p), sleep, now: deps.now },
        { signal, deviceId },
      );
      if (result === 'unsupported') set({ volumeSupported: false });
      return result;
    }

    /**
     * Après un fondu entrant : le volume général a pu changer pendant le fondu
     * (−/+), dont le dernier palier visait l'ancienne cible. On rattrape.
     */
    async function reachTarget(deviceId: string, offset: number) {
      const target = effectiveVolume(get().master, offset);
      if (get().volumeSupported && get().lastSetVolume !== target) await trySetVolume(deviceId, target);
    }

    function toMessage(e: unknown): string {
      return e instanceof EngineError ? e.message : describeSpotifyError(e);
    }

    /**
     * Lance une action (utilisateur, ou enchaînement automatique si `auto`) : annule
     * la précédente, efface l'erreur, capture l'échec.
     */
    async function run(retryWith: () => Promise<void>, body: (ctx: Ctx) => Promise<void>, auto = false) {
      const t = ++token;
      if (!auto) continuationBlocked = false;
      controller?.abort();
      const ctl = new AbortController();
      controller = ctl;
      activeToken = t;
      lastFailed = null;
      errorFromSync = false;
      set({ error: null, transition: null });
      const stale = () => t !== token;
      try {
        await body({ signal: ctl.signal, stale });
      } catch (e) {
        if (!stale()) {
          if (auto) continuationBlocked = true;
          lastFailed = retryWith;
          set({ error: toMessage(e) });
        }
      } finally {
        if (activeToken === t) activeToken = null;
        if (!stale() && get().transition) set({ transition: null });
      }
    }

    const playAmbiance = (id: string, origin: Origin = 'board'): Promise<void> =>
      run(
        () => playAmbiance(id, origin),
        async ({ signal, stale }) => {
          const { currentAmbianceId: previous, currentOrigin } = get();
          set({ transition: { from: previous ? { id: previous, origin: currentOrigin } : null, to: { id, origin } } });
          const deviceId = requireDevice();
          const [uris, offset] = await freshList(id);
          if (stale()) return;
          if (uris.length === 0) throw new EngineError(EMPTY_AMBIANCE);

          const playback = await player.getState();
          if (stale()) return;

          // Volume changé hors de l'app (bouton physique, autre client) : on l'adopte.
          const { lastSetVolume } = get();
          const external = playback?.deviceId === deviceId ? playback.volumePercent : null;
          if (
            external !== null &&
            lastSetVolume !== null &&
            (lastSetAt === null || deps.now() - lastSetAt > ADOPT_SETTLE_MS) &&
            Math.abs(external - lastSetVolume) > EXTERNAL_VOLUME_TOLERANCE
          ) {
            set({ master: clampPercent(external - currentOffset) });
          }

          let silent = false;
          const from = external ?? get().lastSetVolume ?? effectiveVolume(get().master, currentOffset);
          // Déjà à 0 (ex. tap correctif juste après un autre) : pas de fondu, donc pas de silence ajouté.
          // Musique sur un autre appareil : rien à baisser sur celui-ci.
          if (playback?.isPlaying && playback.deviceId === deviceId && get().volumeSupported && from > 0) {
            silent = (await doFade(deviceId, from, 0, signal)) === 'done';
            if (stale()) return;
          }
          if (!silent && get().volumeSupported) {
            await trySetVolume(deviceId, 0);
            if (stale()) return;
          }

          await player.play({ deviceId, uris });
          if (stale()) return;
          started(id, uris, offset);
          set({ currentOrigin: origin });

          if (get().volumeSupported) {
            const r = await doFade(deviceId, 0, effectiveVolume(get().master, offset), signal);
            if (r === 'done' && !stale()) await reachTarget(deviceId, currentOffset);
          }
        },
      );

    /** Une liste vient d'être envoyée à Spotify pour `ambianceId`. */
    function started(ambianceId: string, uris: string[], offset: number) {
      currentOffset = offset;
      currentUris = uris;
      userPaused = false;
      pushRecent(ambianceId, uris[0]);
      set({ currentAmbianceId: ambianceId, currentTrackUri: uris[0], isPlaying: true });
    }

    /**
     * Enchaînement automatique : liste fraîche de la même ambiance sur le même
     * appareil. `faded` (fin du dernier morceau encore en cours) : passage en
     * fondu comme ⏭. Sinon (lecture déjà arrêtée) : pas de fondu sortant, juste
     * le volume effectif courant. Une action utilisateur la remplace (jeton,
     * signal qui interrompt le fondu).
     */
    const continueAmbiance = (id: string, faded: boolean): Promise<void> =>
      run(
        () => continueAmbiance(id, faded),
        async ({ signal, stale }) => {
          const deviceId = requireDevice();
          const [uris, offset] = await freshList(id);
          if (stale()) return;
          if (uris.length === 0) throw new EngineError(EMPTY_AMBIANCE);
          if (faded && get().volumeSupported) {
            const from = get().lastSetVolume ?? effectiveVolume(get().master, currentOffset);
            if (from > 0) {
              await doFade(deviceId, from, 0, signal);
              if (stale()) return;
            }
          }
          await player.play({ deviceId, uris });
          if (stale()) return;
          started(id, uris, offset);
          continuationBlocked = false;
          if (faded && get().volumeSupported) {
            const r = await doFade(deviceId, 0, effectiveVolume(get().master, offset), signal);
            if (r !== 'done' || stale()) return;
          }
          await reachTarget(deviceId, offset);
        },
        true,
      );

    const next = async (): Promise<void> => {
      if (!get().currentAmbianceId) return;
      return run(next, async ({ signal, stale }) => {
        const deviceId = requireDevice();
        const ambianceId = get().currentAmbianceId;
        const uri = get().currentTrackUri;
        if (!ambianceId) return;

        // Apprentissage par skip : un échec ne doit jamais bloquer la musique.
        if (uri) {
          Promise.resolve()
            .then(() => repo.recordSkip(ambianceId, uri))
            .catch(() => {});
        }

        // Dernier morceau de la liste (ou morceau inconnu) : Spotify n'a pas de suivant,
        // on relance une liste fraîche de la même ambiance.
        const idx = uri ? currentUris.indexOf(uri) : -1;
        const atEnd = idx < 0 || idx === currentUris.length - 1;
        let fresh: [string[], number] | null = null;
        if (atEnd) {
          fresh = await freshList(ambianceId);
          if (stale()) return;
          if (fresh[0].length === 0) throw new EngineError(EMPTY_AMBIANCE);
        }

        const from = get().lastSetVolume ?? effectiveVolume(get().master, currentOffset);
        if (get().volumeSupported && from > 0) {
          await doFade(deviceId, from, 0, signal);
          if (stale()) return;
        }

        if (fresh) {
          const [uris, offset] = fresh;
          await player.play({ deviceId, uris });
          if (stale()) return;
          started(ambianceId, uris, offset);
        } else {
          await player.next(deviceId);
          if (stale()) return;
          // Prédiction ; sync() corrige avec l'état réel.
          const nextUri = currentUris[idx + 1];
          pushRecent(ambianceId, nextUri);
          userPaused = false;
          set({ currentTrackUri: nextUri, isPlaying: true });
        }

        if (get().volumeSupported) {
          const r = await doFade(deviceId, 0, effectiveVolume(get().master, currentOffset), signal);
          if (r === 'done' && !stale()) await reachTarget(deviceId, currentOffset);
        }
      });
    };

    /** `launching` : la musique n'a peut-être pas encore démarré, et Spotify refuse alors la pause. */
    const pause = (launching: boolean): Promise<void> =>
      run(() => pause(launching), async ({ stale }) => {
        const deviceId = requireDevice();
        try {
          await player.pause(deviceId);
        } catch (e) {
          const idle = e instanceof SpotifyError && e.kind === 'forbidden' && e.reason !== 'PREMIUM_REQUIRED';
          if (!launching || !idle) throw e;
        }
        if (stale()) return;
        userPaused = true;
        set({ isPlaying: false });
      });

    const resume = (): Promise<void> =>
      run(resume, async ({ stale }) => {
        const deviceId = requireDevice();
        await player.resume(deviceId);
        if (stale()) return;
        userPaused = false;
        set({ isPlaying: true });
        // Une pause pendant un fondu ou un lancement a pu laisser un volume intermédiaire.
        const touched = get().currentAmbianceId || get().lastSetVolume !== null || fadingToken !== null;
        const target = effectiveVolume(get().master, currentOffset);
        if (get().volumeSupported && touched && get().lastSetVolume !== target) {
          await trySetVolume(deviceId, target);
        }
      });

    const togglePause = (): Promise<void> => {
      const { isPlaying, transition } = get();
      return isPlaying || transition ? pause(!isPlaying) : resume();
    };

    const setMaster = async (v: number): Promise<void> => {
      const master = clampPercent(v);
      lastFailed = null;
      errorFromSync = false;
      set({ master, error: null });
      const { deviceId, volumeSupported } = get();
      // Pendant un fondu, reachTarget rattrape la nouvelle valeur à la fin.
      if (!deviceId || !volumeSupported || (activeToken !== null && activeToken === fadingToken)) return;
      try {
        await trySetVolume(deviceId, effectiveVolume(master, currentOffset));
      } catch (e) {
        lastFailed = () => setMaster(v);
        set({ error: toMessage(e) });
      }
    };

    const setOffset = async (id: string, offset: number): Promise<void> => {
      const { deviceId, volumeSupported, currentAmbianceId, master } = get();
      if (id !== currentAmbianceId) return;
      currentOffset = offset;
      // Pendant un fondu, reachTarget rattrape la nouvelle cible à la fin.
      if (!deviceId || !volumeSupported || activeToken !== null) return;
      lastFailed = null;
      errorFromSync = false;
      set({ error: null });
      try {
        await trySetVolume(deviceId, effectiveVolume(master, offset));
      } catch (e) {
        lastFailed = () => setOffset(id, offset);
        set({ error: toMessage(e) });
      }
    };

    /** `silent` : l'appareil est à 0, il faut aussi remonter son volume. */
    const moveTo = (deviceId: string, silent: boolean): Promise<void> =>
      run(
        () => moveTo(deviceId, silent),
        async ({ stale }) => {
          await player.transfer(deviceId);
          if (silent && !stale()) await trySetVolume(deviceId, effectiveVolume(get().master, currentOffset));
        },
      );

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
      const { currentAmbianceId, currentTrackUri } = get();
      const canContinue = !!currentAmbianceId && !userPaused && !continuationBlocked;
      if (!playback) {
        set({ isPlaying: false });
        // Lecture arrêtée d'elle-même (fin de liste) : on enchaîne.
        if (canContinue) await continueAmbiance(currentAmbianceId, false);
        return;
      }
      const uri = playback.trackUri;
      if (uri && uri !== currentTrackUri && currentAmbianceId && currentUris.includes(uri)) {
        pushRecent(currentAmbianceId, uri);
      }
      set({ currentTrackUri: uri, isPlaying: playback.isPlaying });
      if (!canContinue || currentUris.length === 0) return;

      const remaining = playback.durationMs - playback.progressMs;
      // Morceau très court (< 2 fenêtres) : on ne l'écourte pas, le chemin « arrêté » enchaînera.
      const lastPlaying =
        playback.isPlaying &&
        uri === currentUris[currentUris.length - 1] &&
        playback.durationMs > CONTINUE_BEFORE_END_MS * 2 &&
        remaining < CONTINUE_BEFORE_END_MS;
      const stoppedAtEnd =
        !playback.isPlaying &&
        (uri === null || currentUris.includes(uri)) &&
        (playback.progressMs === 0 || remaining <= STOPPED_AT_END_MS);
      if (lastPlaying) await continueAmbiance(currentAmbianceId, true);
      else if (stoppedAtEnd) await continueAmbiance(currentAmbianceId, false);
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
      currentOrigin: 'board',
      transition: null,
      currentTrackUri: null,
      isPlaying: false,
      volumeSupported: true,
      error: null,
      lastSetVolume: null,
      selectDevice(id: string, volume?: number | null) {
        const { deviceId, isPlaying, transition } = get();
        if (id === deviceId) return;
        // Nouvel appareil : capacités de volume et dernier volume envoyé inconnus.
        set({ deviceId: id, volumeSupported: true, lastSetVolume: null });
        // 0 : sans doute un fondu interrompu, on garde le volume général connu.
        if (volume) set({ master: clampPercent(volume - currentOffset) });
        if (!deviceId) return;
        // Un lancement en cours reprend sur le nouvel appareil.
        if (transition) void playAmbiance(transition.to.id, transition.to.origin);
        else if (isPlaying) void moveTo(id, volume === 0);
      },
      light: () => set({ currentOrigin: 'board' }),
      setOffset,
      listDevices: () => player.getDevices(),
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
  /* eslint-disable @typescript-eslint/no-require-imports -- chargement paresseux voulu (voir ci-dessus) */
  const { supabase } = require('../data/supabase') as typeof import('../data/supabase');
  const { createSupabaseRepo } = require('../data/supabaseRepo') as typeof import('../data/supabaseRepo');
  const { phoneVolume } = require('../../modules/phone-volume') as typeof import('../../modules/phone-volume');
  /* eslint-enable @typescript-eslint/no-require-imports */
  const { player, fade } = withPhoneVolume(spotifyPlayer, phoneVolume);
  return (defaultEngine = createEngine({
    player,
    repo: createSupabaseRepo(supabase),
    fade,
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

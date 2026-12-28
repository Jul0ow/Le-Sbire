import { createStore, type StoreApi } from 'zustand/vanilla';

import { plain } from '@/domain/plain';
import { SpotifyError } from '@/spotify/client';
import { describeSpotifyError } from '@/spotify/errors';
import * as spotifyPlayer from '@/spotify/player';
import { LAST_DEVICE_KEY, prefs } from '@/spotify/tokenStore';

export type Listened = { uri: string; name: string; artist: string; durationMs: number; imageUrl?: string | null };

export type ListenPlayer = Pick<typeof spotifyPlayer, 'getDevices' | 'getState' | 'play' | 'pause' | 'resume' | 'seek'>;

export const BACK_MS = 30_000;
export const NO_DEVICE = 'Aucun appareil Spotify ouvert. Ouvre Spotify sur ton PC ou ton téléphone, puis réessaie.';
/** Après une commande, Spotify rend encore l'ancien état un moment. */
const SETTLE_MS = 2000;
/** Écart de durée admis entre deux éditions d'un morceau. */
const SAME_MS = 3000;

export type ListenState = {
  current: Listened | null;
  playing: boolean;
  /** Position connue à l'instant `at`. */
  positionMs: number;
  at: number;
  devices: spotifyPlayer.Device[];
  deviceId: string | null;
  error: string | null;

  /** Cherche les appareils, et reprend le dernier utilisé. */
  findDevices(): Promise<void>;
  chooseDevice(id: string): void;
  play(track: Listened, positionMs?: number): void;
  toggle(): void;
  /** Recule sans descendre sous 0. */
  back(ms?: number): void;
  /** Coupe la musique et oublie le morceau, en quittant la page. */
  stop(): void;
  retry(): void;
  sync(): Promise<void>;
};

/** Spotify remplace un morceau indisponible dans le pays du compte par une autre édition, sous une autre adresse. */
const plays = (state: spotifyPlayer.PlaybackState | null, track: Listened) =>
  !!state &&
  (state.trackUri === track.uri ||
    state.linkedFrom === track.uri ||
    (!!state.trackName &&
      plain(state.trackName) === plain(track.name) &&
      Math.abs(state.durationMs - track.durationMs) < SAME_MS));

export type Listener = StoreApi<ListenState>;

export const positionAt = (s: Pick<ListenState, 'current' | 'playing' | 'positionMs' | 'at'>, now: number) =>
  Math.min(s.current?.durationMs ?? 0, s.positionMs + (s.playing ? now - s.at : 0));

/**
 * Écoute pendant la préparation, sur un appareil Spotify. Les commandes partent une par une, chacune
 * après la réponse de la précédente : Spotify ne garantit pas l'ordre. D'un enchaînement rapide de
 * morceaux, seul le dernier est lancé.
 */
export function createListener(player: ListenPlayer = spotifyPlayer, now: () => number = Date.now): Listener {
  let chain: Promise<void> = Promise.resolve();
  let pending = 0;
  let lastCommand = 0;
  /** Numéro du dernier morceau demandé : une commande pour un autre est abandonnée. */
  let turn = 0;

  return createStore<ListenState>((set, get) => {
    function command(run: () => Promise<void>) {
      const mine = turn;
      pending++;
      chain = chain.then(async () => {
        try {
          if (mine !== turn) return;
          await run();
        } catch (e) {
          if (mine !== turn) return;
          // Spotify refuse une pause sur un morceau déjà arrêté : c'est le résultat voulu.
          const idle = e instanceof SpotifyError && e.kind === 'forbidden' && e.reason !== 'PREMIUM_REQUIRED';
          if (idle && !get().playing) return;
          const lost = e instanceof SpotifyError && e.kind === 'no_device';
          set((s) => ({
            playing: false,
            positionMs: positionAt(s, now()),
            error: lost ? NO_DEVICE : describeSpotifyError(e),
            ...(lost ? { deviceId: null } : null),
          }));
        } finally {
          pending--;
          lastCommand = now();
        }
      });
    }

    async function pickDevice(): Promise<string | null> {
      const devices = await player.getDevices();
      const known = get().deviceId;
      const last = await prefs.get(LAST_DEVICE_KEY);
      const found =
        devices.find((d) => d.id === known) ??
        devices.find((d) => d.id === last) ??
        devices.find((d) => d.isActive) ??
        (devices.length === 1 ? devices[0] : undefined);
      set({ devices, deviceId: found?.id ?? null });
      return found?.id ?? null;
    }

    async function deviceOrFail() {
      const id = get().deviceId ?? (await pickDevice());
      if (id) return id;
      throw new SpotifyError(NO_DEVICE, 404, 'no_device');
    }

    const start = () =>
      command(async () => {
        const deviceId = await deviceOrFail();
        const { current, positionMs } = get();
        if (!current) return;
        await player.play({ deviceId, uris: [current.uri], positionMs });
        set({ at: now(), error: null });
      });

    return {
      current: null,
      playing: false,
      positionMs: 0,
      at: 0,
      devices: [],
      deviceId: null,
      error: null,

      async findDevices() {
        try {
          const id = await pickDevice();
          set((s) => ({ error: id ? (s.error === NO_DEVICE ? null : s.error) : s.devices.length ? null : NO_DEVICE }));
        } catch (e) {
          set({ error: describeSpotifyError(e) });
        }
      },

      chooseDevice(id) {
        void prefs.set(LAST_DEVICE_KEY, id);
        const s = get();
        if (id === s.deviceId) return;
        const wanted = !!s.current && (s.playing || s.error !== null);
        turn++;
        set({ deviceId: id, error: null, positionMs: positionAt(s, now()), at: now(), playing: wanted });
        if (wanted) start();
      },

      play(track, positionMs = 0) {
        turn++;
        set({ current: track, playing: true, positionMs: Math.floor(positionMs), at: now(), error: null });
        start();
      },

      toggle() {
        const s = get();
        if (!s.current) return;
        if (s.playing) {
          set({ playing: false, positionMs: positionAt(s, now()), at: now() });
          command(async () => player.pause(await deviceOrFail()));
          return;
        }
        // On relance le morceau à sa place : « reprendre » relancerait ce qu'un autre appareil a mis depuis.
        const ended = s.positionMs >= s.current.durationMs - 1000;
        turn++;
        set({ playing: true, positionMs: ended ? 0 : s.positionMs, at: now(), error: null });
        start();
      },

      back(ms = BACK_MS) {
        const s = get();
        if (!s.current) return;
        const positionMs = Math.max(0, positionAt(s, now()) - ms);
        set({ positionMs, at: now() });
        if (s.playing) command(async () => player.seek(await deviceOrFail(), positionAt(get(), now())));
      },

      stop() {
        const { playing, deviceId } = get();
        turn++;
        set({ current: null, playing: false, positionMs: 0, error: null });
        if (playing && deviceId) command(() => player.pause(deviceId));
      },

      retry() {
        const s = get();
        turn++;
        if (!s.current) {
          void s.findDevices();
          return;
        }
        set({ playing: true, at: now(), error: null });
        start();
      },

      async sync() {
        const mine = turn;
        const quiet = () => pending === 0 && now() - lastCommand > SETTLE_MS && turn === mine;
        if (!get().current || !quiet()) return;
        const state = await player.getState().catch(() => undefined);
        const { current } = get();
        if (state === undefined || !current || !quiet()) return;
        if (!state || !plays(state, current)) {
          // Fini, ou remplacé depuis Spotify.
          set((s) => (s.playing ? { playing: false, positionMs: positionAt(s, now()), at: now() } : s));
          return;
        }
        set({ playing: state.isPlaying, positionMs: state.progressMs, at: now() });
      },
    };
  });
}

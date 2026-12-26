import type { PhoneVolume } from '../../modules/phone-volume';
import type { Device } from '../spotify/player';
import * as spotifyPlayer from '../spotify/player';
import { FADE_MS, fade as spotifyFade } from './fader';

type SpotifyPlayer = Pick<
  typeof spotifyPlayer,
  'getDevices' | 'getState' | 'play' | 'pause' | 'resume' | 'next' | 'setVolume' | 'transfer'
>;

/**
 * Le lecteur Spotify, avec le volume d'Android quand la musique joue sur ce téléphone : Spotify
 * n'y règle pas le volume à distance, et l'annonce à 100 quoi qu'il arrive.
 */
export function withPhoneVolume(player: SpotifyPlayer, phone: PhoneVolume | null) {
  const known = new Map<string, Device>();
  /** Dernier réglage demandé : un cran d'Android couvre plusieurs pour cent. */
  let last: { step: number; percent: number } | null = null;

  /** Le volume d'Android, si `deviceId` est ce téléphone et que Spotify n'en règle pas le volume. */
  function phoneFor(deviceId: string): PhoneVolume | null {
    const d = known.get(deviceId);
    if (!phone || !d || d.supportsVolume || d.type.toLowerCase() !== 'smartphone') return null;
    const s = phone.getState();
    return !s.fixed && (s.names.includes(d.name) || s.playing) ? phone : null;
  }

  async function learn(): Promise<Device[]> {
    const list = await player.getDevices();
    for (const d of list) known.set(d.id, d);
    return list;
  }

  async function resolve(deviceId: string): Promise<PhoneVolume | null> {
    if (phone && !known.has(deviceId)) await learn();
    return phoneFor(deviceId);
  }

  function toStep(p: PhoneVolume, percent: number): number {
    const { max } = p.getState();
    const step = percent <= 0 ? 0 : Math.max(1, Math.round((percent / 100) * max));
    last = { step, percent };
    return step;
  }

  function percentOf(p: PhoneVolume): number {
    const { step, max } = p.getState();
    return last?.step === step ? last.percent : Math.round((step / max) * 100);
  }

  const fade: typeof spotifyFade = async (from, to, deps, opts = {}) => {
    const { signal, deviceId, durationMs = FADE_MS } = opts;
    const p = deviceId ? await resolve(deviceId) : null;
    if (!p) return spotifyFade(from, to, deps, opts);
    if (signal?.aborted) return 'aborted';
    const cancel = () => p.cancelFade();
    signal?.addEventListener('abort', cancel);
    try {
      const done = await p.fadeTo(toStep(p, to), durationMs);
      if (!done || signal?.aborted) return 'aborted';
      await deps.setVolume(to);
      return 'done';
    } finally {
      signal?.removeEventListener('abort', cancel);
    }
  };

  return {
    fade,
    player: {
      ...player,
      async getDevices() {
        const list = await learn();
        return list.map((d) => {
          const p = phoneFor(d.id);
          return p ? { ...d, supportsVolume: true, volumePercent: percentOf(p) } : d;
        });
      },
      async getState() {
        const state = await player.getState();
        const p = state && (await resolve(state.deviceId));
        return p ? { ...state, volumePercent: percentOf(p) } : state;
      },
      async setVolume(deviceId: string, percent: number) {
        const p = await resolve(deviceId);
        if (p) p.setStep(toStep(p, percent));
        else await player.setVolume(deviceId, percent);
      },
    },
  };
}

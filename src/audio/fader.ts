import { SpotifyError } from '../spotify/client';

/** Durée par défaut d'un fondu. */
export const FADE_MS = 2500;

export type FadeDeps = {
  setVolume(p: number): Promise<void>;
  sleep(ms: number): Promise<void>;
};

export type FadeOptions = {
  durationMs?: number;
  steps?: number;
  signal?: AbortSignal;
};

/**
 * Fondu linéaire par paliers. Avant chaque palier on attend `durationMs / steps`
 * (donc `steps` pauses, durée totale ≈ durationMs), puis on applique le volume.
 * Le signal est vérifié avant et après chaque pause. Sans écart (`from === to`),
 * rien à faire : ni appel, ni attente.
 */
export async function fade(
  from: number,
  to: number,
  deps: FadeDeps,
  opts: FadeOptions = {},
): Promise<'done' | 'aborted' | 'unsupported'> {
  const { durationMs = FADE_MS, steps = 10, signal } = opts;
  if (signal?.aborted) return 'aborted';
  if (from === to) return 'done';
  const interval = durationMs / steps;
  for (let i = 1; i <= steps; i++) {
    if (signal?.aborted) return 'aborted';
    await deps.sleep(interval);
    if (signal?.aborted) return 'aborted';
    const volume = i === steps ? to : Math.round(from + ((to - from) * i) / steps);
    try {
      await deps.setVolume(volume);
    } catch (e) {
      if (e instanceof SpotifyError && e.kind === 'volume_unsupported') return 'unsupported';
      throw e;
    }
  }
  return 'done';
}

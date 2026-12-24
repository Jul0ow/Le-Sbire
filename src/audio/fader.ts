import { SpotifyError } from '../spotify/client';

/** Durée d'une descente ou d'une montée : 2,5 s pour un changement d'ambiance complet. */
export const FADE_MS = 1250;
/** 8 paliers par sens, soit 16 en tout : retenu à l'oreille (docs/essai-fondu.md). */
export const FADE_STEPS = 8;

export type FadeDeps = {
  setVolume(p: number): Promise<void>;
  sleep(ms: number): Promise<void>;
  /** Horloge : si elle est fournie, le délai de réponse de l'appareil est déduit des pauses. */
  now?(): number;
};

export type FadeOptions = {
  durationMs?: number;
  steps?: number;
  signal?: AbortSignal;
  /** Appareil concerné, pour qui choisit la façon de faire le fondu. */
  deviceId?: string;
};

/**
 * Fondu linéaire par paliers. Avant chaque palier on attend `durationMs / steps`
 * (donc `steps` pauses, durée totale ≈ durationMs), puis on applique le volume.
 * Le signal est vérifié avant et après chaque pause. Sans écart (`from === to`),
 * rien à faire : ni appel, ni attente. Un appareil lent fait sauter des paliers
 * plutôt que d'allonger le fondu.
 */
export async function fade(
  from: number,
  to: number,
  deps: FadeDeps,
  opts: FadeOptions = {},
): Promise<'done' | 'aborted' | 'unsupported'> {
  const { durationMs = FADE_MS, steps = FADE_STEPS, signal } = opts;
  if (signal?.aborted) return 'aborted';
  if (from === to) return 'done';
  const interval = durationMs / steps;
  let late = 0;
  for (let i = 1; i <= steps; i++) {
    if (signal?.aborted) return 'aborted';
    if (late >= interval && i < steps) {
      late -= interval;
      continue;
    }
    await deps.sleep(Math.max(0, interval - late));
    if (signal?.aborted) return 'aborted';
    const volume = i === steps ? to : Math.round(from + ((to - from) * i) / steps);
    const sent = deps.now?.() ?? 0;
    try {
      await deps.setVolume(volume);
      late = (deps.now?.() ?? 0) - sent;
    } catch (e) {
      if (e instanceof SpotifyError && e.kind === 'volume_unsupported') return 'unsupported';
      throw e;
    }
  }
  return 'done';
}

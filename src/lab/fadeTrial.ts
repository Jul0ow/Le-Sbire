/** Essai jetable : un fondu piloté à distance tient-il en 2,5 s sur un appareil donné ? */
export type TrialDeps = {
  setVolume(percent: number): Promise<void>;
  readVolume(): Promise<number | null>;
  switchTrack(): Promise<void>;
  sleep(ms: number): Promise<void>;
  now(): number;
  cancelled(): boolean;
};

export type FadeReport = {
  totalMs: number;
  /** Durée du changement de morceau. */
  switchMs: number;
  /** Délai de réponse de chaque réglage du volume. */
  delays: number[];
  /** Paliers sautés parce que l'appareil ou le réseau a pris du retard. */
  skipped: number;
};

export const TRIAL_MS = 2500;
/** Au-delà, l'essai est raté. */
export const TRIAL_LIMIT_MS = 3000;

async function timed(deps: TrialDeps, action: () => Promise<void>): Promise<number> {
  const start = deps.now();
  await action();
  return deps.now() - start;
}

/**
 * Descend à 0, change de morceau, remonte à `volume`. Chaque commande attend la réponse de la
 * précédente, car Spotify ne garantit pas leur ordre ; les paliers en retard sont sautés.
 */
export async function runFade(volume: number, steps: number, deps: TrialDeps): Promise<FadeReport> {
  const started = deps.now();
  const perHalf = Math.max(1, Math.round(steps / 2));
  const stepMs = TRIAL_MS / 2 / perHalf;
  const report: FadeReport = { totalMs: 0, switchMs: 0, delays: [], skipped: 0 };

  const half = async (from: number, to: number) => {
    const start = deps.now();
    for (let i = 1; i <= perHalf && !deps.cancelled(); i++) {
      const wait = start + i * stepMs - deps.now();
      if (wait > 0) await deps.sleep(wait);
      const due = Math.min(perHalf, Math.max(i, Math.floor((deps.now() - start) / stepMs)));
      report.skipped += due - i;
      i = due;
      const target = Math.round(from + ((to - from) * i) / perHalf);
      report.delays.push(await timed(deps, () => deps.setVolume(target)));
    }
  };

  try {
    await half(volume, 0);
    if (!deps.cancelled()) {
      report.switchMs = await timed(deps, deps.switchTrack);
      await half(0, volume);
    }
  } catch (e) {
    await deps.setVolume(volume).catch(() => {});
    throw e;
  }
  if (deps.cancelled()) await deps.setVolume(volume).catch(() => {});
  report.totalMs = deps.now() - started;
  return report;
}

const PROBE_LIMIT_MS = 6000;

/**
 * Change le volume et attend que Spotify annonce la nouvelle valeur. Rend le délai, ou null si elle
 * n'arrive jamais. Spotify peut l'annoncer en retard : null ne prouve pas que l'appareil a refusé.
 */
export async function volumeEcho(volume: number, deps: TrialDeps): Promise<number | null> {
  const probe = volume >= 20 ? volume - 10 : volume + 10;
  try {
    await deps.setVolume(probe);
    const start = deps.now();
    while (deps.now() - start < PROBE_LIMIT_MS && !deps.cancelled()) {
      await deps.sleep(500);
      const read = await deps.readVolume();
      // Certains appareils arrondissent à leurs propres crans.
      if (read !== null && Math.abs(read - probe) < Math.abs(read - volume)) return deps.now() - start;
    }
    return null;
  } finally {
    await deps.setVolume(volume).catch(() => {});
  }
}

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

export function summarize(steps: number, reports: FadeReport[]): string {
  const delays = reports.flatMap((r) => r.delays).sort((a, b) => a - b);
  const longest = Math.max(...reports.map((r) => r.totalMs));
  const onTime = reports.filter((r) => r.totalMs < TRIAL_LIMIT_MS).length;
  const skipped = reports.reduce((n, r) => n + r.skipped, 0);
  return [
    `${steps} paliers : ${onTime} sur ${reports.length} en moins de 3 s (le plus long : ${seconds(longest)})`,
    `réponse médiane ${Math.round(delays[Math.floor(delays.length / 2)] ?? 0)} ms, la pire ${Math.round(delays.at(-1) ?? 0)} ms`,
    `changement de morceau jusqu'à ${Math.round(Math.max(...reports.map((r) => r.switchMs)))} ms, ${skipped} paliers sautés`,
  ].join('\n');
}

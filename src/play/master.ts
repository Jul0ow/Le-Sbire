import { DEFAULT_MASTER } from '@/audio/engine';

export const MASTER_KEY = 'master';

export function parseMaster(raw: string | null): number {
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : DEFAULT_MASTER;
}

export const MIN_OFFSET = -30;
export const MAX_OFFSET = 30;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampOffset(offset: number): number {
  return clamp(offset, MIN_OFFSET, MAX_OFFSET);
}

export function effectiveVolume(master: number, offset: number): number {
  return clamp(master + offset, 0, 100);
}

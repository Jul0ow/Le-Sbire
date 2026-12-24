import { radius } from './theme.generated';

const INSET = 1.75;
const R = radius.tile - 1.5;

/** Contour d'une tuile : part du milieu du bord haut, dans le sens horaire. */
export function outline(w: number, h: number): { d: string; length: number } {
  const k = INSET;
  const arc = `A${R} ${R} 0 0 1 `;
  const d =
    `M${w / 2} ${k}H${w - k - R}${arc}${w - k} ${k + R}V${h - k - R}${arc}${w - k - R} ${h - k}` +
    `H${k + R}${arc}${k} ${h - k - R}V${k + R}${arc}${k + R} ${k}Z`;
  const length = 2 * (w - 2 * k - 2 * R) + 2 * (h - 2 * k - 2 * R) + 2 * Math.PI * R;
  return { d, length };
}

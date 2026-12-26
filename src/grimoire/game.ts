import type { TileState } from './types';

export const RELATIVE_MAX = 30;
export const VOLUME_STEP = 5;

/** D'où une ambiance a été lancée : seul le tableau allume une tuile. */
export type Origin = 'board' | 'library';
type Launch = { id: string; origin: Origin };

export type GameState = {
  current: Launch | null;
  target: Launch | null;
  /** Change à chaque fondu lancé, pour relancer la minuterie. */
  fadeId: number;
  playing: boolean;
  device: string | null;
  volume: number;
  relative: Record<string, number>;
  track: number;
};

export type GameAction =
  | { type: 'launch'; id: string; origin: Origin }
  | { type: 'fadeEnd'; fadeId: number }
  | { type: 'toggle' }
  | { type: 'next' }
  | { type: 'device'; name: string | null }
  | { type: 'volume'; value: number }
  | { type: 'relative'; id: string; value: number };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Le fondu aboutit : la cible devient l'ambiance en cours. */
const settle = (s: GameState): GameState =>
  s.target ? { ...s, current: s.target, target: null, track: 0 } : s;

export function gameReducer(s: GameState, a: GameAction): GameState {
  switch (a.type) {
    case 'launch': {
      if (!s.device) return s;
      // Toucher sa tuile allume une ambiance venue de la bibliothèque ; l'inverse n'éteint rien.
      const light = (l: Launch): Launch => (a.origin === 'board' ? { ...l, origin: 'board' } : l);
      if (s.current?.id === a.id) return { ...s, current: light(s.current), target: null, playing: true };
      if (s.target?.id === a.id && light(s.target).origin === s.target.origin) return s;
      return { ...s, target: { id: a.id, origin: a.origin }, fadeId: s.fadeId + 1, playing: true };
    }
    case 'fadeEnd':
      // Une minuterie périmée ne termine pas le fondu suivant.
      return a.fadeId === s.fadeId ? settle(s) : s;
    case 'toggle':
      if (!s.device || !(s.current || s.target)) return s;
      return { ...settle(s), playing: !s.playing };
    case 'next':
      return s.device && s.current ? { ...s, track: s.track + 1, playing: true } : s;
    case 'device':
      return a.name ? { ...s, device: a.name } : { ...s, device: null, target: null, playing: false };
    case 'volume':
      return { ...s, volume: clamp(a.value, 0, 100) };
    case 'relative':
      return { ...s, relative: { ...s.relative, [a.id]: clamp(a.value, -RELATIVE_MAX, RELATIVE_MAX) } };
  }
}

/** Ce qu'il faut savoir pour allumer les tuiles. */
export type Lights = Pick<GameState, 'current' | 'target' | 'playing' | 'device'>;

function stateOf(s: Lights, id: string, visible: (l: Launch) => boolean): TileState {
  if (!s.device) return 'rest';
  if (s.target?.id === id && visible(s.target)) return 'fading';
  if (s.current?.id === id && visible(s.current)) return s.target ? 'leaving' : s.playing ? 'active' : 'paused';
  return 'rest';
}

/** État d'une tuile du tableau. */
export const tileState = (s: Lights, id: string) => stateOf(s, id, (l) => l.origin === 'board');

/** État d'une rangée de la bibliothèque, qui montre toujours ce qui joue. */
export const rowState = (s: Lights, id: string) => stateOf(s, id, () => true);

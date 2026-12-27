import { useWindowDimensions, type PressableStateCallbackType } from 'react-native';

import { color } from '@/grimoire/theme.generated';

/**
 * Grimoire en version sobre, pour « Préparer » sur PC. Écarts décidés avec l'écran de jeu :
 * l'ambre marque la sélection et la cire l'action principale.
 */
export const ink = {
  page: color.leather,
  panel: color.page,
  hover: color.parchment,
  text: color.text,
  muted: color.textMuted,
  faint: color.textFaint,
  gold: color.textGold,
  line: color.bronzeLine,
  lineHover: color.bronze,
  selected: color.amber,
  action: color.wax,
  actionHover: '#7f2218',
  actionLineHover: color.bronzeBright,
  scrim: 'rgba(8,5,2,0.72)',
} as const;

export const font = { title: 'Almendra-Bold', body: 'FiraSans-Regular', strong: 'FiraSans-Medium' } as const;

export const RADIUS = 4;
export const NAV_WIDTH = 196;
/** Taille minimale : en dessous, la page défile au lieu de se tasser. */
export const MIN_PAGE = { width: 1100, height: 720 } as const;
const NARROW = 1240;

export const usePanelWidth = () => (useWindowDimensions().width <= NARROW ? 376 : 400);

/** react-native-web ajoute le survol à l'état d'un Pressable ; React Native ne le connaît pas. */
export const isHovered = (s: PressableStateCallbackType) => !!(s as { hovered?: boolean }).hovered;

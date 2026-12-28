import { StyleSheet, useWindowDimensions, type PressableStateCallbackType, type ViewStyle } from 'react-native';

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
export const NARROW = 1240;

export const usePanelWidth = () => (useWindowDimensions().width <= NARROW ? 376 : 400);

/** react-native-web ajoute le survol à l'état d'un Pressable ; React Native ne le connaît pas. */
export const isHovered = (s: PressableStateCallbackType) => !!(s as { hovered?: boolean }).hovered;

/** Styles de texte courants. */
export const txt = StyleSheet.create({
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 19, color: ink.text },
  muted: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: ink.muted },
  note: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: ink.muted },
  small: { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: ink.faint },
  strong: { fontFamily: font.strong, fontSize: 14, lineHeight: 19, color: ink.text },
  name: { fontFamily: font.title, fontSize: 17, lineHeight: 20, color: ink.text },
  h2: { fontFamily: font.title, fontSize: 20, lineHeight: 26, color: ink.text },
});

/** Propriétés du web absentes des types de React Native (`onKeyDown`, `dataSet`, `href`…). */
export const web = (props: Record<string, unknown>) => props as object;
/** Style CSS absent des types de React Native. */
export const css = (style: Record<string, unknown>) => style as unknown as ViewStyle;

import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { web } from './kit';

type Props = {
  /** Texte entier, montré au survol : le texte affiché peut être coupé. */
  tip: string;
  children?: ReactNode;
  style?: StyleProp<TextStyle>;
  lines?: number;
  /** Adresse Spotify à ouvrir dans un autre onglet. */
  href?: string;
};

/** Texte qui peut être coupé, avec son infobulle, et un lien si on en donne un. */
export function Tip({ tip, children, style, lines = 1, href }: Props) {
  return (
    <Text
      ref={(node) => {
        (node as unknown as Element | null)?.setAttribute?.('title', tip);
      }}
      numberOfLines={lines}
      style={style}
      {...(href
        ? web({ href, role: 'link', hrefAttrs: { target: '_blank', rel: 'noreferrer' }, dataSet: { spotify: '' } })
        : null)}
    >
      {children ?? tip}
    </Text>
  );
}

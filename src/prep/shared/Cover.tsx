import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ink, RADIUS, web } from '../ui/kit';

type Props = { url?: string | null; size: number | '100%'; href?: string; label?: string };

/** Pochette Spotify : jamais recadrée, recolorée ni recouverte, coins de 4 px. */
export function Cover({ url, size, href, label }: Props) {
  const picture = (
    <View style={[styles.box, { width: size }]}>
      {url ? <Image source={{ uri: url }} contentFit="contain" accessibilityLabel={href ? undefined : label} style={styles.image} /> : null}
    </View>
  );
  if (!href) return picture;
  return (
    <View {...web({ href, role: 'link', 'aria-label': label, hrefAttrs: { target: '_blank', rel: 'noreferrer' } })} style={styles.link}>
      {picture}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexShrink: 0, aspectRatio: 1, borderRadius: RADIUS, overflow: 'hidden', backgroundColor: ink.hover },
  image: { width: '100%', height: '100%' },
  link: { flexShrink: 0, borderRadius: RADIUS },
});

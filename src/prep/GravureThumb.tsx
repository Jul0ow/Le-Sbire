import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { Ambiance } from '@/domain/types';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { fieldTint } from '@/grimoire/Lettrine';

/** Repère visuel d'une ambiance dans les listes ; décoratif, le nom est toujours à côté. */
export function GravureThumb({ ambiance, size = 24 }: { ambiance: Ambiance; size?: number }) {
  const motif = motifOf(ambiance);
  const { image } = pictureOf(motif);
  return (
    <View aria-hidden style={[styles.box, { width: size, height: size, backgroundColor: fieldTint(motif) }]}>
      {image ? <Image source={image} contentFit="cover" style={styles.image} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 4, overflow: 'hidden' },
  image: { flex: 1 },
});

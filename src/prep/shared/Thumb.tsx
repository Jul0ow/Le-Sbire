import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { Ambiance } from '@/domain/types';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { fieldTint } from '@/grimoire/Lettrine';

/** Vignette d'une ambiance ; décorative, le nom est toujours à côté. */
export function Thumb({ ambiance, dim }: { ambiance: Pick<Ambiance, 'place' | 'nuance' | 'motif'>; dim?: boolean }) {
  const motif = motifOf(ambiance);
  const { image } = pictureOf(motif);
  return (
    <View aria-hidden style={[styles.box, { backgroundColor: fieldTint(motif) }, dim && styles.dim]}>
      {image ? <Image source={image} contentFit="cover" contentPosition={{ left: '50%', top: '30%' }} style={styles.image} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 52, height: 40, flexShrink: 0, borderRadius: 3, overflow: 'hidden' },
  image: { flex: 1, filter: [{ brightness: 1.35 }] },
  dim: { opacity: 0.45 },
});

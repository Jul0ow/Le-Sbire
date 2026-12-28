import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { Ambiance } from '@/domain/types';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { fieldTint } from '@/grimoire/Lettrine';

import { css, font, ink, RADIUS, txt } from '../ui/kit';

/** Dessin d'une épingle : gravure, touche, nom. */
export function PinCard({ ambiance, slot, height }: { ambiance: Ambiance | null; slot: number; height: number }) {
  const motif = ambiance ? motifOf(ambiance) : 'autre';
  const { image } = pictureOf(motif);
  const small = height < 120;
  return (
    <View style={[styles.card, { height }, ambiance ? { backgroundColor: fieldTint(motif) } : styles.free]}>
      {image ? <Image source={image} contentFit="cover" contentPosition={{ left: '50%', top: '30%' }} style={styles.fill} /> : null}
      {ambiance ? <View style={[styles.fill, styles.veil]} /> : null}
      <View style={styles.key}>
        <Text style={styles.keyText}>{slot}</Text>
      </View>
      <View style={[styles.words, small && styles.wordsSmall]}>
        {ambiance ? (
          <Text numberOfLines={1} style={small ? txt.name : styles.place}>
            {ambiance.place}
          </Text>
        ) : null}
        <Text numberOfLines={1} style={[txt.small, styles.nuance]}>
          {ambiance ? ambiance.nuance : 'libre'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS, overflow: 'hidden', boxShadow: `inset 0 0 0 1px ${ink.line}` },
  free: { boxShadow: 'none', borderWidth: 1, borderStyle: 'dashed', borderColor: ink.lineHover },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  veil: css({ backgroundImage: 'linear-gradient(180deg, rgba(22,14,8,0) 25%, rgba(22,14,8,0.96) 80%)' }),
  key: { position: 'absolute', left: 8, top: 8, width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ink.lineHover, borderRadius: RADIUS, backgroundColor: 'rgba(26,15,7,0.9)' },
  keyText: { fontFamily: font.strong, fontSize: 18, lineHeight: 22, color: ink.text },
  words: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  wordsSmall: { bottom: 6 },
  place: { fontFamily: font.title, fontSize: 19, lineHeight: 22, color: ink.text },
  nuance: { color: ink.muted },
});

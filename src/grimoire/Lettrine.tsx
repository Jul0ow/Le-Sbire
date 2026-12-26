import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Motif } from './Motif';
import { color, shadow, size, type } from './theme.generated';
import type { FieldId, MotifId } from './types';

const FIELDS: Record<FieldId, string> = {
  combat: color.fieldCombat,
  foret: color.fieldForet,
  grotte: color.fieldGrotte,
  mer: color.fieldMer,
  ville: color.fieldVille,
  taverne: color.fieldTaverne,
  chateau: color.fieldChateau,
  rituel: color.fieldRituel,
};

/** Teinte d'un motif ; « autre » prend celle de la ville, faute d'en avoir une. */
export const fieldTint = (motif: MotifId, field?: FieldId) => FIELDS[field ?? (motif === 'autre' ? 'ville' : motif)];

export type LettrineProps = {
  letter: string;
  motif: MotifId;
  /** Teinte, quand l'ambiance n'a pas la sienne. */
  field?: FieldId;
  /** Part couverte d'or, de 0 à 1, en partant du bas. */
  gilded: SharedValue<number>;
};

/** Décorative : le nom entier est porté par le bouton qui la contient. */
export function Lettrine({ letter, motif, field, gilded }: LettrineProps) {
  const tint = fieldTint(motif, field);
  const rising = useAnimatedStyle(() => ({ height: gilded.value * size.lettrine }));
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { backgroundColor: tint, boxShadow: shadow.lettrine }]}
    >
      <Motif id={motif} stroke={color.filigree} />
      <Text allowFontScaling={false} style={[styles.letter, styles.plain]}>
        {letter}
      </Text>
      <Animated.View style={[styles.gild, rising]}>
        <View style={[styles.box, styles.gold]}>
          <Motif id={motif} stroke={color.onGoldFiligree} />
          <Text allowFontScaling={false} style={[styles.letter, styles.onGold]}>
            {letter}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: size.lettrine, height: size.lettrine },
  letter: { ...type.initialLetter, width: size.lettrine, textAlign: 'center', includeFontPadding: false },
  plain: {
    color: color.initial,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  onGold: { color: color.onGold },
  gild: { position: 'absolute', left: 0, bottom: 0, width: size.lettrine, overflow: 'hidden' },
  gold: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundImage: `linear-gradient(155deg, ${color.goldLight} 0%, ${color.gold} 48%, ${color.goldDark} 100%)`,
    boxShadow: shadow.gilded,
  },
});

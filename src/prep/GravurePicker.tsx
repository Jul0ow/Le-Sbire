import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GRAVURES, motifOf } from '@/grimoire/gravures';
import type { FieldId, MotifId } from '@/grimoire/types';
import { colors, spacing } from '@/ui/theme';

type GravurePickerProps = {
  place: string;
  nuance: string;
  /** null : pas encore choisie. */
  motif?: MotifId | null;
  onPick(motif: MotifId): void;
};

/** Gravure de la tuile en jeu. Sans choix, l'app en propose une d'après le lieu. */
export function GravurePicker({ place, nuance, motif: chosen, onPick }: GravurePickerProps) {
  const current = motifOf({ place, nuance, motif: chosen });
  const choice = (motif: MotifId, label: string, image?: number) => (
    <Pressable
      key={motif}
      accessibilityRole="button"
      accessibilityLabel={image ? `Gravure ${label}` : label}
      accessibilityState={{ selected: motif === current }}
      onPress={() => onPick(motif)}
      style={[styles.choice, motif === current && styles.selected]}
    >
      {image ? <Image source={image} contentFit="cover" style={styles.image} /> : null}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{chosen ? 'Gravure' : 'Gravure (proposée d’après le lieu)'}</Text>
      <View style={styles.row}>
        {(Object.keys(GRAVURES) as FieldId[]).map((id) => choice(id, GRAVURES[id].label, GRAVURES[id].image))}
        {choice('autre', 'Sans gravure')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  title: { color: colors.text, fontSize: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: {
    width: 104,
    minHeight: 48,
    justifyContent: 'flex-end',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  selected: { borderColor: colors.accent },
  image: { height: 64 },
  label: { color: colors.text, fontSize: 13, textAlign: 'center', padding: 6 },
});

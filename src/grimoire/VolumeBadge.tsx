import { StyleSheet, Text, View } from 'react-native';

import { signed } from './text';
import { color, radius, type } from './theme.generated';

/** Rien à 0. */
export function VolumeBadge({ value }: { value: number }) {
  if (!value) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{signed(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingHorizontal: 7,
    borderRadius: radius.chip,
    backgroundColor: color.chip,
    boxShadow: `inset 0 0 0 1px ${color.bronze}`,
  },
  text: { ...type.badge, color: color.textGold, fontVariant: ['tabular-nums'] },
});

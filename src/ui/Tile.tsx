import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from './theme';

export type TileProps = {
  color: string;
  icon: string;
  label: string;
  active?: boolean;
  empty?: boolean;
  onPress?: () => void;
};

// Grosse tuile d'ambiance (aperçu de tableau et écran de jeu). Purement visuelle.
export function Tile({ color, icon, label, active, empty, onPress }: TileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!empty }}
      onPress={empty ? undefined : onPress}
      style={[
        styles.tile,
        { backgroundColor: empty ? colors.border : color },
        active && styles.active,
        empty && styles.empty,
      ]}
    >
      <MaterialCommunityIcons
        name={icon as never}
        size={36}
        color={empty ? colors.textMuted : colors.text}
      />
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
      {empty ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>vide</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 110,
    borderRadius: 12,
    padding: spacing.md,
    justifyContent: 'space-between',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  active: { borderColor: colors.text },
  empty: { opacity: 0.6 },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.bg,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { color: colors.textMuted, fontSize: 12 },
});

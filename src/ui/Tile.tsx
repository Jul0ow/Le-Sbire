import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from './theme';

export type TileProps = {
  color: string;
  icon: string;
  label: string;
  empty?: boolean;
};

// Tuile d'ambiance dans l'aperçu d'un tableau. L'écran de jeu a la sienne (src/grimoire).
export function Tile({ color, icon, label, empty }: TileProps) {
  return (
    <View style={styles.cell}>
      <View
        accessible
        accessibilityLabel={empty ? `${label}, vide` : label}
        style={[styles.tile, { backgroundColor: empty ? colors.border : color }, empty && styles.empty]}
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1 },
  tile: {
    flex: 1,
    minHeight: 120,
    borderRadius: 12,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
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

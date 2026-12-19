import { useEffect } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from './theme';

export type TileProps = {
  color: string;
  icon: string;
  label: string;
  active?: boolean;
  empty?: boolean;
  onPress?: () => void;
  /** Hauteur dictée par la grille (écran de jeu) : pas de hauteur minimale, contenu resserré. */
  compact?: boolean;
};

// Grosse tuile d'ambiance (aperçu de tableau et écran de jeu). Purement visuelle.
export function Tile({ color, icon, label, active, empty, onPress, compact }: TileProps) {
  const pulse = useAnimatedValue(1);
  useEffect(() => {
    // Pas d'animation sous Jest : une boucle infinie y laisserait des minuteurs.
    if (!active || process.env.NODE_ENV === 'test') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.8,
          duration: 900,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [active, pulse]);

  return (
    <Animated.View style={[styles.cell, { opacity: pulse }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: !!active, disabled: !!empty }}
        disabled={!!empty}
        onPress={empty ? undefined : onPress}
        style={[
          styles.tile,
          compact && styles.compact,
          { backgroundColor: empty ? colors.border : color },
          active && styles.active,
          empty && styles.empty,
        ]}
      >
        <MaterialCommunityIcons
          name={icon as never}
          size={compact ? 28 : 36}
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
    </Animated.View>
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
    borderWidth: 3,
    borderColor: 'transparent',
  },
  compact: { minHeight: 0, padding: spacing.sm, overflow: 'hidden' },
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

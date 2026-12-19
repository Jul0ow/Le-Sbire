import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { colors, spacing } from './theme';

type Props = {
  title: string;
  label?: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, label, onPress, variant = 'ghost', disabled, style }: Props) {
  const bg =
    variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger : colors.border;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.btn, { backgroundColor: bg }, style, disabled && styles.disabled]}
    >
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 48 dp minimum : cible tactile confortable à une main, dans la pénombre.
  btn: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
  },
  disabled: { opacity: 0.4 },
  text: { color: colors.text, fontWeight: '600' },
});

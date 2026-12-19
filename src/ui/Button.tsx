import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing } from './theme';

type Props = {
  title: string;
  label?: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
};

export function Button({ title, label, onPress, variant = 'ghost', disabled }: Props) {
  const bg =
    variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger : colors.border;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.btn, { backgroundColor: bg }, disabled && styles.disabled]}
    >
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: 8 },
  disabled: { opacity: 0.4 },
  text: { color: colors.text, fontWeight: '600' },
});

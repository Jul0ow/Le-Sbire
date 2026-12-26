import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from './theme';

type Props = { message: string; danger?: boolean; onConfirm: () => void; onCancel: () => void };

// Confirmation en ligne (Alert/window.confirm ne marchent pas partout).
export function ConfirmBar({ message, danger, onConfirm, onCancel }: Props) {
  return (
    <View style={styles.box}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Confirmer"
          onPress={onConfirm}
          style={[styles.btn, { backgroundColor: danger ? colors.danger : colors.accent }]}
        >
          <Text style={styles.label}>Confirmer</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Annuler"
          onPress={onCancel}
          style={[styles.btn, { backgroundColor: colors.border }]}
        >
          <Text style={styles.label}>Annuler</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.bg, borderRadius: 8, padding: spacing.sm, gap: spacing.sm },
  message: { color: colors.text, fontSize: 15 },
  row: { flexDirection: 'row', gap: spacing.sm },
  btn: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: 8 },
  label: { color: colors.text, fontWeight: '600' },
});

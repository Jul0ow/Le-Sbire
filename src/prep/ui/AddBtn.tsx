import { Pressable, StyleSheet, Text } from 'react-native';

import { font, ink, isHovered, RADIUS } from './kit';

/** Le « + » au bout d'une ligne. */
export function AddBtn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={(s) => [styles.btn, isHovered(s) && !disabled && styles.hover, disabled && styles.off]}
    >
      <Text style={styles.text}>+</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 32, height: 32, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ink.line, borderRadius: RADIUS },
  hover: { borderColor: ink.selected },
  off: { opacity: 0.35 },
  text: { fontFamily: font.body, fontSize: 18, lineHeight: 22, color: ink.text },
});

import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ink, isHovered, RADIUS } from './kit';

type Props = {
  label?: string;
  selected: boolean;
  onPress: (e: { shiftKey: boolean }) => void;
  children: ReactNode;
};

/** Ligne à choisir dans une liste ; l'ambre entoure celle qui l'est. */
export function Row({ label, selected, onPress, children }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={selected}
      accessibilityState={{ selected }}
      onPress={(e) => onPress({ shiftKey: !!(e.nativeEvent as unknown as { shiftKey?: boolean } | undefined)?.shiftKey })}
      style={(s) => [styles.row, (isHovered(s) || selected) && styles.lit, selected && styles.on]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 5, paddingHorizontal: 8, borderRadius: RADIUS },
  lit: { backgroundColor: ink.hover },
  on: { boxShadow: `inset 0 0 0 2px ${ink.selected}` },
});

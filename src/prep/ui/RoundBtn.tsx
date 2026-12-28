import type { ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, type HostInstance } from 'react-native';

import { ink, isHovered } from './kit';

type Props = { label: string; onPress: () => void; size?: number; ref?: Ref<HostInstance>; children: ReactNode };

/** Petit bouton rond, sans cadre, dans une ligne. */
export function RoundBtn({ label, onPress, size = 32, ref, children }: Props) {
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(s) => [styles.btn, { width: size, height: size, borderRadius: size / 2 }, isHovered(s) && styles.hover]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  hover: { backgroundColor: ink.page },
});

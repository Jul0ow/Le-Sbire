import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';

import { TextAction } from './Buttons';
import { Parchment } from './Parchment';
import { color, radius, shadow, size, space, type } from './theme.generated';
import { Title } from './Title';
import { useBack } from './useBack';

const SHEET_MS = 220;

type SheetProps = {
  title: string;
  action?: { label: string; onPress: () => void };
  bottomInset: number;
  onClose: () => void;
  children: ReactNode;
};

/** Feuille du bas, avec son voile. */
export function Sheet({ title, action, bottomInset, onClose, children }: SheetProps) {
  useBack(true, onClose);
  return (
    <View style={styles.fill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={[styles.fill, styles.scrim]} />
      <Animated.View
        entering={SlideInDown.duration(SHEET_MS).easing(Easing.out(Easing.ease))}
        style={[styles.sheet, { paddingBottom: 28 + bottomInset }]}
      >
        <Parchment />
        <View pointerEvents="none" style={[styles.outer, { bottom: 5 + bottomInset }]}>
          <View style={styles.inner} />
        </View>
        <View style={styles.head}>
          <Title size={type.sheetTitle.fontSize} style={styles.title}>
            {title}
          </Title>
          {action ? <TextAction {...action} /> : null}
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 3 },
  scrim: { backgroundColor: color.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4,
    paddingTop: 20,
    paddingHorizontal: space.sheet,
    backgroundColor: color.parchment,
    boxShadow: shadow.sheet,
  },
  outer: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    borderWidth: 1.5,
    borderColor: color.bronzeBright,
    borderRadius: radius.panel,
  },
  inner: { flex: 1, margin: 2.5, borderWidth: 1, borderColor: color.bronzeLine, borderRadius: 2 },
  head: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { ...type.sheetTitle, flexShrink: 1, color: color.textStrong },
});

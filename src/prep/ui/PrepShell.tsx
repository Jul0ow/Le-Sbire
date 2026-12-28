import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { ink, MIN_PAGE } from './kit';
import { SideNav, type PrepPage } from './SideNav';

/** Cadre de « Préparer » sur PC : navigation à gauche, page à droite. */
export function PrepShell({ current, reviewCount, children }: { current?: PrepPage; reviewCount?: number; children: ReactNode }) {
  return (
    <View style={[styles.window, SCROLL]}>
      <View style={styles.frame}>
        <SideNav current={current} reviewCount={reviewCount} />
        <View role="main" style={styles.main}>
          {children}
        </View>
      </View>
    </View>
  );
}

/** `auto` n'existe que sur le web. */
const SCROLL = { overflow: 'auto' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  window: { flex: 1, backgroundColor: ink.page },
  frame: { flexGrow: 1, flexShrink: 0, flexBasis: '100%', flexDirection: 'row', minWidth: MIN_PAGE.width, minHeight: MIN_PAGE.height },
  main: { flex: 1, minWidth: 0 },
});

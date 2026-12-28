import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Title } from '@/grimoire/Title';

import { Btn } from './Btn';
import { font, ink, usePanelWidth } from './kit';

type Props = {
  title: string;
  onClose: () => void;
  /** Action du panneau, tenue en bas. */
  footer?: ReactNode;
  children?: ReactNode;
};

/** Panneau droit. Un seul à la fois : création, renommage et fusion s'y remplacent. */
export function SidePanel({ title, onClose, footer, children }: Props) {
  return (
    <View role="complementary" aria-label={title} style={[styles.panel, { width: usePanelWidth() }]}>
      <View style={styles.head}>
        <View style={styles.grow}>
          <Title size={22} level={2} style={styles.title}>
            {title}
          </Title>
        </View>
        <Btn icon title="×" label="Fermer" onPress={onClose} />
      </View>
      <View style={styles.body}>{children}</View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexShrink: 0,
    gap: 16,
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: ink.panel,
    borderLeftWidth: 1,
    borderLeftColor: ink.line,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: ink.text },
  body: { flex: 1, minHeight: 0, gap: 16 },
});

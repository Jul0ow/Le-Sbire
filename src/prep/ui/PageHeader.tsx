import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Title } from '@/grimoire/Title';

import { font, ink } from './kit';

type Props = {
  title: string;
  /** Ce qui suit reste contre le titre, au lieu d'aller à droite. */
  tight?: boolean;
  children?: ReactNode;
};

/** Titre de la page, puis sa recherche et son action principale. */
export function PageHeader({ title, tight, children }: Props) {
  return (
    <View style={styles.header}>
      <View style={[styles.titleBox, tight && styles.tight]}>
        <Title size={26} level={1} style={styles.title}>
          {title}
        </Title>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 73,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: ink.line,
  },
  titleBox: { flexGrow: 1, flexShrink: 0 },
  tight: { flexGrow: 0, marginRight: 8 },
  title: { fontFamily: font.title, fontSize: 26, lineHeight: 32, color: ink.text },
});

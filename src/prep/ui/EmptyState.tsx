import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Title } from '@/grimoire/Title';

import { font, ink } from './kit';

/** Page sans contenu : ce qui manque, et le bouton pour avancer. */
export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={styles.box}>
      <Title size={24} level={2} style={styles.title}>
        {title}
      </Title>
      <Text style={styles.text}>{text}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontFamily: font.title, fontSize: 24, lineHeight: 30, color: ink.text },
  text: { maxWidth: 360, marginBottom: 8, textAlign: 'center', fontFamily: font.body, fontSize: 16, lineHeight: 22, color: ink.muted },
});

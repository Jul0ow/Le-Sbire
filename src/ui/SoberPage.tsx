import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Title } from '@/grimoire/Title';
import { useGrimoireFonts } from '@/grimoire/useGrimoireFonts';
import { font, ink } from '@/prep/ui/kit';

/** Page centrée hors de « Préparer » : connexion, retour de Spotify, partie sans tableau. */
export function SoberPage({ title, children }: { title: string; children?: ReactNode }) {
  const ready = useGrimoireFonts();
  return (
    <SafeAreaView style={styles.root}>
      {ready ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.column}>
            <Title size={32} level={1} lines={3} style={styles.title}>
              {title}
            </Title>
            {children}
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ink.page },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 380, gap: 16 },
  title: { marginBottom: 4, fontFamily: font.title, fontSize: 32, lineHeight: 40, color: ink.text },
});

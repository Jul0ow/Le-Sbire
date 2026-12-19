import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useActiveBoard } from '@/data/queries';
import { ScreenShell } from '@/ui/ScreenShell';

export default function Index() {
  const router = useRouter();
  const active = useActiveBoard();
  const canPlay = !!active.data;

  return (
    <ScreenShell title="Le Sbire">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/prep/library' as never)}
        style={[styles.button, styles.prep]}
      >
        <Text style={styles.label}>Préparer</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canPlay }}
        disabled={!canPlay}
        onPress={() => router.push('/play' as never)}
        style={[styles.button, styles.play, !canPlay && styles.disabled]}
      >
        <Text style={styles.label}>Jouer</Text>
      </Pressable>
      {!canPlay && !active.isLoading ? (
        <Text style={styles.hint}>Aucun tableau actif — prépare une séance</Text>
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 96, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  prep: { backgroundColor: '#2C2C3A' },
  play: { backgroundColor: '#1DB954' },
  disabled: { opacity: 0.4 },
  label: { color: '#F2F2F7', fontSize: 24, fontWeight: '700' },
  hint: { color: '#A0A0B0', fontSize: 16 },
});

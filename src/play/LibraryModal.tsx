import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAmbiances } from '@/data/queries';
import type { Ambiance } from '@/domain/types';
import { Button } from '@/ui/Button';
import { colors, spacing } from '@/ui/theme';

type Props = { onPlay(ambianceId: string): void; onClose(): void };

// Bibliothèque de secours : ambiances groupées par lieu, grosses cibles, pas de recherche.
export function LibraryModal({ onPlay, onClose }: Props) {
  const ambiances = useAmbiances().data ?? [];
  const groups = useMemo(() => {
    const m = new Map<string, Ambiance[]>();
    for (const a of ambiances) m.set(a.place, [...(m.get(a.place) ?? []), a]);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [ambiances]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          {groups.map(([place, list]) => (
            <View key={place} style={styles.group}>
              <Text style={styles.place}>{place}</Text>
              {list.map((a) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Jouer ${a.place} › ${a.nuance}`}
                  onPress={() => onPlay(a.id)}
                  style={[styles.item, { backgroundColor: a.color }]}
                >
                  <Text style={styles.itemText}>{a.nuance}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Fermer" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.lg },
  group: { gap: spacing.sm },
  place: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
  item: { minHeight: 64, borderRadius: 12, padding: spacing.md, justifyContent: 'center' },
  itemText: { color: colors.text, fontSize: 20, fontWeight: '700' },
  footer: { padding: spacing.md },
});

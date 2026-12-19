import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { keys, useAmbiances, useRepo } from '@/data/queries';
import type { Ambiance } from '@/domain/types';
import { Button } from '@/ui/Button';
import { colors, spacing } from '@/ui/theme';

type Props = { onPlay(ambianceId: string): void; onClose(): void };

// Bibliothèque de secours : ambiances groupées par lieu, grosses cibles, pas de recherche.
export function LibraryModal({ onPlay, onClose }: Props) {
  const repo = useRepo();
  const data = useAmbiances().data;
  const ambiances = useMemo(() => data ?? [], [data]);
  // Mêmes clés de cache que les tuiles ; une ambiance vide (connue comme telle) est inerte.
  const entries = useQueries({
    queries: ambiances.map((a) => ({ queryKey: keys.entries(a.id), queryFn: () => repo.listEntries(a.id) })),
  });
  const empty = new Set(
    ambiances.filter((a, i) => entries[i]?.data?.filter((e) => e.status === 'kept').length === 0).map((a) => a.id),
  );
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
              {list.map((a) => {
                const isEmpty = empty.has(a.id);
                return (
                  <Pressable
                    key={a.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Jouer ${a.place} › ${a.nuance}`}
                    accessibilityState={{ disabled: isEmpty }}
                    disabled={isEmpty}
                    onPress={isEmpty ? undefined : () => onPlay(a.id)}
                    style={[styles.item, { backgroundColor: isEmpty ? colors.border : a.color }, isEmpty && styles.empty]}
                  >
                    <Text style={[styles.itemText, isEmpty && styles.emptyText]}>
                      {a.nuance}
                      {isEmpty ? ' (vide)' : ''}
                    </Text>
                  </Pressable>
                );
              })}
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
  empty: { opacity: 0.6 },
  emptyText: { color: colors.textMuted },
  footer: { padding: spacing.md },
});

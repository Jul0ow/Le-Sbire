import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAmbiances, useBoards, useSaveTiles, useTiles } from '@/data/queries';
import { useKeptCounts } from '@/data/useKeptCounts';
import type { Ambiance } from '@/domain/types';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';
import { TileGrid } from '@/ui/TileGrid';
import { colors, spacing } from '@/ui/theme';

const MIN = 5;
const MAX = 8;
const RANGE_MESSAGE = 'Entre 5 et 8 tuiles';

type Row = { ambianceId: string; label: string };

const defaultLabel = (a: Ambiance) => `${a.place} › ${a.nuance}`;

export default function BoardEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const boardId = String(id);
  const tilesQuery = useTiles(boardId);
  if (!tilesQuery.isSuccess) return <ScreenShell title="Tableau" />;
  // Les tuiles enregistrées initialisent l'édition une seule fois (un refetch ne l'écrase pas) ;
  // changer de tableau remonte l'éditeur.
  const initialRows = tilesQuery.data.map((t) => ({ ambianceId: t.ambianceId, label: t.label ?? '' }));
  return <BoardForm key={boardId} boardId={boardId} initialRows={initialRows} />;
}

function BoardForm({ boardId, initialRows }: { boardId: string; initialRows: Row[] }) {
  const boards = useBoards().data ?? [];
  const ambiances = useAmbiances().data ?? [];
  const counts = useKeptCounts(ambiances);
  const saveTiles = useSaveTiles();
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [message, setMessage] = useState<string | null>(null);

  const board = boards.find((b) => b.id === boardId);
  const byId = (aid: string) => ambiances.find((a) => a.id === aid);
  const selected = rows.filter((r) => byId(r.ambianceId));
  const valid = selected.length >= MIN && selected.length <= MAX;

  const toggle = (aid: string) => {
    setMessage(null);
    setRows((rs) =>
      rs.some((r) => r.ambianceId === aid)
        ? rs.filter((r) => r.ambianceId !== aid)
        : rs.length >= MAX
          ? rs
          : [...rs, { ambianceId: aid, label: '' }],
    );
  };
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const setLabel = (i: number, label: string) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, label } : r)));

  const save = () => {
    if (!valid) return;
    saveTiles.mutate(
      {
        boardId,
        tiles: selected.map((r, position) => ({
          position,
          ambianceId: r.ambianceId,
          label: r.label.trim() || null,
        })),
      },
      {
        onSuccess: () => setMessage('Tableau enregistré'),
        onError: (e) => setMessage(e instanceof Error ? e.message : 'Enregistrement impossible'),
      },
    );
  };

  const preview = selected.map((r) => {
    const a = byId(r.ambianceId) as Ambiance;
    return {
      key: a.id,
      color: a.color,
      icon: a.icon,
      label: r.label.trim() || defaultLabel(a),
      empty: (counts[a.id] ?? 0) === 0,
    };
  });

  return (
    <ScreenShell title={board ? `Tableau : ${board.name}` : 'Tableau'}>
      <Text style={styles.section}>Ambiances ({selected.length})</Text>
      <View style={styles.chips}>
        {ambiances.map((a) => {
          const on = rows.some((r) => r.ambianceId === a.id);
          return (
            <Pressable
              key={a.id}
              accessibilityRole="checkbox"
              accessibilityLabel={defaultLabel(a)}
              accessibilityState={{ checked: on }}
              onPress={() => toggle(a.id)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <View style={[styles.dot, { backgroundColor: a.color }]} />
              <Text style={styles.text}>{defaultLabel(a)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Ordre et libellés</Text>
      {rows.map((r, i) => {
        const a = byId(r.ambianceId);
        if (!a) return null;
        return (
          <View key={r.ambianceId} style={styles.row}>
            <Text style={styles.text}>
              {i + 1}. {defaultLabel(a)}
            </Text>
            <TextInput
              accessibilityLabel={`Libellé ${defaultLabel(a)}`}
              placeholder="Libellé facultatif"
              placeholderTextColor={colors.textMuted}
              value={r.label}
              onChangeText={(t) => setLabel(i, t)}
              style={[styles.input, styles.flex]}
            />
            <Button
              title="↑"
              label={`Monter ${defaultLabel(a)}`}
              disabled={i === 0}
              onPress={() => move(i, -1)}
            />
            <Button
              title="↓"
              label={`Descendre ${defaultLabel(a)}`}
              disabled={i === rows.length - 1}
              onPress={() => move(i, 1)}
            />
          </View>
        );
      })}

      <Text style={styles.section}>Aperçu</Text>
      <TileGrid tiles={preview} />

      {!valid ? <Text style={styles.error}>{RANGE_MESSAGE}</Text> : null}
      {message ? <Text style={styles.muted}>{message}</Text> : null}
      <Button title="Enregistrer" variant="primary" disabled={!valid} onPress={save} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { color: colors.text, fontSize: 18, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.border },
  dot: { width: 12, height: 12, borderRadius: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  input: {
    minWidth: 140,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
});

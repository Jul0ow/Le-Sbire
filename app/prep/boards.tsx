import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useBoards, useDeleteBoard, useSaveBoard, useSetActiveBoard } from '@/data/queries';
import { Button } from '@/ui/Button';
import { ConfirmBar } from '@/ui/ConfirmBar';
import { ScreenShell } from '@/ui/ScreenShell';
import { colors, spacing } from '@/ui/theme';

export default function Boards() {
  const router = useRouter();
  const boards = useBoards().data ?? [];
  const save = useSaveBoard();
  const remove = useDeleteBoard();
  const activate = useSetActiveBoard();
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const create = () => {
    const n = name.trim();
    if (!n) return;
    save.mutate({ name: n });
    setName('');
  };

  return (
    <ScreenShell title="Tableaux">
      <View style={styles.create}>
        <TextInput
          accessibilityLabel="Nom du tableau"
          placeholder="Nom du nouveau tableau"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
          style={[styles.input, styles.flex]}
        />
        <Button title="Créer" variant="primary" disabled={!name.trim()} onPress={create} />
      </View>
      {boards.length === 0 ? <Text style={styles.muted}>Aucun tableau</Text> : null}
      {boards.map((b) => (
        <View key={b.id} style={[styles.row, b.isActive && styles.rowActive]}>
          {renaming?.id === b.id ? (
            <View style={styles.create}>
              <TextInput
                accessibilityLabel="Nouveau nom"
                value={renaming.name}
                onChangeText={(t) => setRenaming({ id: b.id, name: t })}
                style={[styles.input, styles.flex]}
              />
              <Button
                title="Valider"
                variant="primary"
                disabled={!renaming.name.trim()}
                onPress={() => {
                  save.mutate({ id: b.id, name: renaming.name.trim() });
                  setRenaming(null);
                }}
              />
              <Button title="Annuler" onPress={() => setRenaming(null)} />
            </View>
          ) : (
            <Text style={styles.name}>
              {b.name}
              {b.isActive ? ' · actif' : ''}
            </Text>
          )}
          {deleting === b.id ? (
            <ConfirmBar
              danger
              message={`Supprimer le tableau « ${b.name} » ?`}
              onConfirm={() => {
                remove.mutate(b.id);
                setDeleting(null);
              }}
              onCancel={() => setDeleting(null)}
            />
          ) : (
            <View style={styles.actions}>
              <Button
                title="Composer"
                label={`Composer ${b.name}`}
                onPress={() => router.push(`/prep/board/${b.id}` as never)}
              />
              <Button
                title="Activer"
                label={`Activer ${b.name}`}
                variant="primary"
                disabled={b.isActive}
                onPress={() => activate.mutate(b.id)}
              />
              <Button
                title="Renommer"
                label={`Renommer ${b.name}`}
                onPress={() => setRenaming({ id: b.id, name: b.name })}
              />
              <Button
                title="Supprimer"
                label={`Supprimer ${b.name}`}
                variant="danger"
                onPress={() => setDeleting(b.id)}
              />
            </View>
          )}
        </View>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  create: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  rowActive: { borderColor: colors.accent },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  name: { color: colors.text, fontSize: 18, fontWeight: '600' },
  muted: { color: colors.textMuted },
});

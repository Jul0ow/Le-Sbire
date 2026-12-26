import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  useAmbiances,
  useDeleteAmbiance,
  useMergeAmbiances,
  useSaveAmbiance,
} from '@/data/queries';
import type { Ambiance } from '@/domain/types';
import type { MotifId } from '@/grimoire/types';
import { GravurePicker } from '@/prep/GravurePicker';
import { GravureThumb } from '@/prep/GravureThumb';
import { Button } from '@/ui/Button';
import { ConfirmBar } from '@/ui/ConfirmBar';
import { ScreenShell } from '@/ui/ScreenShell';
import { colors, spacing } from '@/ui/theme';
import { useKeptCounts } from '@/data/useKeptCounts';

type Pending =
  | { kind: 'delete'; ambiance: Ambiance }
  | { kind: 'merge'; ambiance: Ambiance; targetId?: string };

const name = (a: Ambiance) => `${a.place} ${a.nuance}`;

/** Encore obligatoires dans la base ; la gravure les a remplacés à l'écran. */
const UNUSED_LOOK = { color: colors.border, icon: 'tree' };

function CreateForm() {
  const save = useSaveAmbiance();
  const [place, setPlace] = useState('');
  const [nuance, setNuance] = useState('');
  const [motif, setMotif] = useState<MotifId | null>(null);
  const valid = place.trim() !== '' && nuance.trim() !== '';

  const create = () => {
    save.mutate(
      { place: place.trim(), nuance: nuance.trim(), motif, volumeOffset: 0, ...UNUSED_LOOK },
      {
        onSuccess: () => {
          setPlace('');
          setNuance('');
          setMotif(null);
        },
      },
    );
  };

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Nouvelle ambiance</Text>
      <TextInput
        placeholder="Lieu"
        placeholderTextColor={colors.textMuted}
        value={place}
        onChangeText={setPlace}
        style={styles.input}
      />
      <TextInput
        placeholder="Nuance"
        placeholderTextColor={colors.textMuted}
        value={nuance}
        onChangeText={setNuance}
        style={styles.input}
      />
      <GravurePicker place={place} nuance={nuance} motif={motif} onPick={setMotif} />
      {save.isError ? <Text style={styles.error}>Création impossible, réessaie</Text> : null}
      <Button title="Créer" variant="primary" disabled={!valid} onPress={create} />
    </View>
  );
}

function AmbianceRow({
  ambiance,
  kept,
  onMerge,
  onDelete,
}: {
  ambiance: Ambiance;
  kept: number;
  onMerge: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const save = useSaveAmbiance();
  const [editing, setEditing] = useState(false);
  const [place, setPlace] = useState(ambiance.place);
  const [nuance, setNuance] = useState(ambiance.nuance);

  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${name(ambiance)}`}
          onPress={() => router.push(`/prep/ambiance/${ambiance.id}` as never)}
          style={styles.rowMain}
        >
          <GravureThumb ambiance={ambiance} size={40} />
          <Text style={styles.nuance}>{ambiance.nuance}</Text>
          <Text style={styles.count}>{kept === 1 ? '1 morceau' : `${kept} morceaux`}</Text>
          {kept === 0 ? <Text style={styles.badge}>vide</Text> : null}
        </Pressable>
      </View>
      <View style={styles.actions}>
        <Button
          title="Renommer"
          label={`Renommer ${name(ambiance)}`}
          onPress={() => setEditing((e) => !e)}
        />
        <Button title="Fusionner" label={`Fusionner ${name(ambiance)}`} onPress={onMerge} />
        <Button
          title="Supprimer"
          label={`Supprimer ${name(ambiance)}`}
          variant="danger"
          onPress={onDelete}
        />
      </View>
      {editing ? (
        <View style={styles.edit}>
          <TextInput
            accessibilityLabel="Lieu"
            value={place}
            onChangeText={setPlace}
            style={styles.input}
          />
          <TextInput
            accessibilityLabel="Nuance"
            value={nuance}
            onChangeText={setNuance}
            style={styles.input}
          />
          <Button
            title="Enregistrer"
            variant="primary"
            disabled={!place.trim() || !nuance.trim()}
            onPress={() =>
              save.mutate(
                { ...ambiance, place: place.trim(), nuance: nuance.trim() },
                { onSuccess: () => setEditing(false) },
              )
            }
          />
        </View>
      ) : null}
    </View>
  );
}

export default function Library() {
  const ambiances = useAmbiances();
  const kept = useKeptCounts(ambiances.data ?? []);
  const del = useDeleteAmbiance();
  const merge = useMergeAmbiances();
  const [pending, setPending] = useState<Pending | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Ambiance[]>();
    for (const a of ambiances.data ?? []) map.set(a.place, [...(map.get(a.place) ?? []), a]);
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'fr'))
      .map(([place, list]) => ({
        place,
        list: [...list].sort((x, y) => x.nuance.localeCompare(y.nuance, 'fr')),
      }));
  }, [ambiances.data]);

  const close = () => setPending(null);

  return (
    <ScreenShell title="Bibliothèque">
      <CreateForm />
      {groups.map((g) => (
        <View key={g.place} style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{g.place}</Text>
          {g.list.map((a) => (
            <View key={a.id}>
              <AmbianceRow
                ambiance={a}
                kept={kept[a.id] ?? 0}
                onMerge={() => setPending({ kind: 'merge', ambiance: a })}
                onDelete={() => setPending({ kind: 'delete', ambiance: a })}
              />
              {pending?.ambiance.id === a.id ? (
                pending.kind === 'delete' ? (
                  <ConfirmBar
                    danger
                    message={`Supprimer « ${name(a)} » et ses morceaux ?`}
                    onCancel={close}
                    onConfirm={() => del.mutate(a.id, { onSuccess: close })}
                  />
                ) : (
                  <View style={styles.edit}>
                    <Text style={styles.count}>Fusionner dans :</Text>
                    <View style={styles.wrap}>
                      {(ambiances.data ?? [])
                        .filter((t) => t.id !== a.id)
                        .map((t) => (
                          <Button
                            key={t.id}
                            title={name(t)}
                            label={`Vers ${name(t)}`}
                            variant={pending.targetId === t.id ? 'primary' : 'ghost'}
                            onPress={() => setPending({ ...pending, targetId: t.id })}
                          />
                        ))}
                    </View>
                    {pending.targetId ? (
                      <ConfirmBar
                        message={`Déplacer les morceaux de « ${name(a)} » vers la cible, puis supprimer « ${name(a)} » ?`}
                        onCancel={close}
                        onConfirm={() =>
                          merge.mutate(
                            { sourceId: a.id, targetId: pending.targetId as string },
                            { onSuccess: close },
                          )
                        }
                      />
                    ) : (
                      <Button title="Annuler" onPress={close} />
                    )}
                  </View>
                )
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md, gap: spacing.sm },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700' },
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.danger },
  row: { gap: spacing.sm, paddingVertical: spacing.sm },
  rowHead: { flexDirection: 'row' },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  nuance: { color: colors.text, fontSize: 16 },
  count: { color: colors.textMuted, fontSize: 14 },
  badge: {
    color: colors.text,
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.sm,
    borderRadius: 8,
    overflow: 'hidden',
    fontSize: 12,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  edit: { gap: spacing.sm, marginTop: spacing.sm },
});

import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  useAmbiances,
  useEntries,
  useRemoveEntry,
  useSaveAmbiance,
  useUpsertEntry,
} from '@/data/queries';
import type { Rating, TrackEntry } from '@/domain/types';
import { GravurePicker } from '@/prep/GravurePicker';
import { clampOffset } from '@/domain/volume';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';
import { SpotifyAttribution } from '@/ui/SpotifyAttribution';
import { colors, spacing } from '@/ui/theme';

const STEP = 5;
const NEXT_RATING: Record<string, Rating> = { none: 'ok', ok: 'perfect', perfect: null };
const RATING_LABEL: Record<string, string> = { none: 'aucune', ok: 'ok', perfect: 'parfait' };

const formatOffset = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Row({ entry }: { entry: TrackEntry }) {
  const upsert = useUpsertEntry();
  const remove = useRemoveEntry();
  const ratingKey = entry.rating ?? 'none';
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.name}>{entry.name}</Text>
        <Text style={styles.artist}>{entry.artist}</Text>
      </View>
      <Button
        title={RATING_LABEL[ratingKey]}
        label={`Note ${entry.name}`}
        onPress={() => upsert.mutate({ ...entry, rating: NEXT_RATING[ratingKey] })}
      />
      <Button
        title={entry.status === 'kept' ? 'Écarter' : 'Garder'}
        label={`${entry.status === 'kept' ? 'Écarter' : 'Garder'} ${entry.name}`}
        onPress={() =>
          upsert.mutate({ ...entry, status: entry.status === 'kept' ? 'discarded' : 'kept' })
        }
      />
      <Button
        title="Retirer"
        label={`Retirer ${entry.name}`}
        variant="danger"
        onPress={() => remove.mutate({ ambianceId: entry.ambianceId, trackUri: entry.trackUri })}
      />
    </View>
  );
}

export default function AmbianceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ambiances = useAmbiances();
  const entries = useEntries(id);
  const save = useSaveAmbiance();
  const ambiance = ambiances.data?.find((a) => a.id === id);
  const list = entries.data ?? [];
  const kept = list.filter((e) => e.status === 'kept');
  const discarded = list.filter((e) => e.status === 'discarded');

  const setOffset = (delta: number) => {
    if (ambiance) save.mutate({ ...ambiance, volumeOffset: clampOffset(ambiance.volumeOffset + delta) });
  };

  return (
    <ScreenShell title={ambiance ? `${ambiance.place} — ${ambiance.nuance}` : 'Ambiance'}>
      {ambiance ? (
        <View style={styles.offset}>
          <Text style={styles.name}>Décalage de volume</Text>
          <Button title="−" label="Diminuer le volume" onPress={() => setOffset(-STEP)} />
          <Text accessibilityLabel="Décalage actuel" style={styles.name}>
            {formatOffset(ambiance.volumeOffset)}
          </Text>
          <Button title="+" label="Augmenter le volume" onPress={() => setOffset(STEP)} />
        </View>
      ) : null}
      {ambiance ? <GravurePicker ambiance={ambiance} onPick={(motif) => save.mutate({ ...ambiance, motif })} /> : null}
      {save.isError ? <Text style={styles.error}>Enregistrement impossible, réessaie</Text> : null}
      <Text style={styles.heading}>Gardés ({kept.length})</Text>
      {kept.map((e) => (
        <Row key={e.trackUri} entry={e} />
      ))}
      <Text style={styles.heading}>Écartés ({discarded.length})</Text>
      {discarded.map((e) => (
        <Row key={e.trackUri} entry={e} />
      ))}
      <SpotifyAttribution />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  offset: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.sm,
  },
  name: { color: colors.text, fontSize: 16 },
  error: { color: colors.danger },
  artist: { color: colors.textMuted, fontSize: 13 },
});

import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAmbiances, useResetSkips, useToReview, useUpsertEntry } from '@/data/queries';
import type { TrackEntry } from '@/domain/types';
import { describeSpotifyError } from '@/spotify/errors';
import * as player from '@/spotify/player';
import { prefs } from '@/spotify/tokenStore';
import { Button } from '@/ui/Button';
import { DevicePicker, LAST_DEVICE_KEY } from '@/ui/DevicePicker';
import { ScreenShell } from '@/ui/ScreenShell';
import { SpotifyAttribution } from '@/ui/SpotifyAttribution';
import { colors, spacing } from '@/ui/theme';

const EXCERPT_RATIO = 0.3;

export default function Review() {
  const toReview = useToReview();
  const ambiances = useAmbiances().data ?? [];
  const reset = useResetSkips();
  const upsert = useUpsertEntry();
  const [deviceId, setDeviceId] = useState<string | null | undefined>(undefined);
  const [pickFor, setPickFor] = useState<TrackEntry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void prefs.get(LAST_DEVICE_KEY).then((id) => alive && setDeviceId(id));
    return () => {
      alive = false;
    };
  }, []);

  const listen = (e: TrackEntry, device: string) => {
    player
      .play({
        deviceId: device,
        uris: [e.trackUri],
        positionMs: Math.floor(e.durationMs * EXCERPT_RATIO),
      })
      .then(() => setError(null))
      .catch((err) => setError(describeSpotifyError(err)));
  };
  const onListen = (e: TrackEntry) => {
    if (deviceId) listen(e, deviceId);
    else setPickFor(e);
  };

  const rows = toReview.data ?? [];
  const ambianceName = (id: string) => {
    const a = ambiances.find((x) => x.id === id);
    return a ? `${a.place} › ${a.nuance}` : '';
  };

  return (
    <ScreenShell title="À revoir">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {pickFor ? (
        <View style={styles.pick}>
          <Text style={styles.muted}>Choisis l'appareil où écouter l'extrait.</Text>
          <DevicePicker
            onSelect={(id) => {
              setDeviceId(id);
              const e = pickFor;
              setPickFor(null);
              listen(e, id);
            }}
          />
        </View>
      ) : null}
      {toReview.isSuccess && rows.length === 0 ? (
        <Text style={styles.muted}>Rien à revoir</Text>
      ) : null}
      {rows.map((e) => (
        <View key={`${e.ambianceId}|${e.trackUri}`} style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.name}>{e.name}</Text>
            <Text style={styles.muted}>
              {e.artist} · {ambianceName(e.ambianceId)}
            </Text>
            <Text style={styles.muted}>
              {e.skipCount} zappage{e.skipCount > 1 ? 's' : ''}
            </Text>
          </View>
          <View style={styles.actions}>
            <Button title="Écouter" label={`Écouter ${e.name}`} onPress={() => onListen(e)} />
            <Button
              title="Garder"
              label={`Garder ${e.name}`}
              variant="primary"
              onPress={() => reset.mutate({ ambianceId: e.ambianceId, trackUri: e.trackUri })}
            />
            <Button
              title="Écarter"
              label={`Écarter ${e.name}`}
              variant="danger"
              onPress={() => upsert.mutate({ ...e, status: 'discarded' })}
            />
          </View>
        </View>
      ))}
      <SpotifyAttribution />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  row: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  pick: { gap: spacing.sm, marginBottom: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
});

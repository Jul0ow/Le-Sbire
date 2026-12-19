import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEngine } from '@/audio/engine';
import { keys, useActiveBoard, useAmbiances, useEntries, useRepo } from '@/data/queries';
import { LibraryModal } from '@/play/LibraryModal';
import { MASTER_KEY, MASTER_STEP, stepMaster } from '@/play/master';
import { StartSheet } from '@/play/StartSheet';
import { prefs } from '@/spotify/tokenStore';
import { Button } from '@/ui/Button';
import { ErrorLine } from '@/ui/ErrorLine';
import { ScreenShell } from '@/ui/ScreenShell';
import { SpotifyAttribution } from '@/ui/SpotifyAttribution';
import { TileGrid } from '@/ui/TileGrid';
import { colors, spacing } from '@/ui/theme';

// Lecture de l'état Spotify ; 5 s laisse plusieurs occasions d'enchaîner avant la fin
// de liste (fenêtre de CONTINUE_BEFORE_END_MS = 20 s dans le moteur).
const SYNC_MS = 5000;

function NowPlaying({ ambianceId, uri }: { ambianceId: string; uri: string | null }) {
  const entry = useEntries(ambianceId).data?.find((e) => e.trackUri === uri);
  if (!entry) return <Text style={styles.muted}>—</Text>;
  return (
    <Text style={styles.track} numberOfLines={1}>
      {entry.name} · {entry.artist}
    </Text>
  );
}

export default function Play() {
  useKeepAwake();
  const router = useRouter();
  const repo = useRepo();
  const board = useActiveBoard();
  const ambiances = useAmbiances().data ?? [];
  const e = {
    deviceId: useEngine((s) => s.deviceId),
    master: useEngine((s) => s.master),
    current: useEngine((s) => s.currentAmbianceId),
    uri: useEngine((s) => s.currentTrackUri),
    playing: useEngine((s) => s.isPlaying),
    error: useEngine((s) => s.error),
    selectDevice: useEngine((s) => s.selectDevice),
    setMaster: useEngine((s) => s.setMaster),
    playAmbiance: useEngine((s) => s.playAmbiance),
    next: useEngine((s) => s.next),
    togglePause: useEngine((s) => s.togglePause),
    sync: useEngine((s) => s.sync),
    retry: useEngine((s) => s.retry),
  };
  const [choosing, setChoosing] = useState(false);
  const [library, setLibrary] = useState(false);

  const { sync } = e;
  useEffect(() => {
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, SYNC_MS);
    return () => clearInterval(id);
  }, [sync]);

  const tiles = board.data?.tiles ?? [];
  const counts = useQueries({
    queries: tiles.map((t) => ({
      queryKey: keys.entries(t.ambianceId),
      queryFn: () => repo.listEntries(t.ambianceId),
    })),
  });

  if (!board.data) {
    if (board.isLoading) return <ScreenShell />;
    return (
      <ScreenShell>
        <Text style={styles.muted}>Aucun tableau actif — prépare une séance</Text>
        <Button title="Tableaux" variant="primary" onPress={() => router.push('/prep/boards')} />
      </ScreenShell>
    );
  }

  const gridTiles = tiles.flatMap((t, i) => {
    const a = ambiances.find((x) => x.id === t.ambianceId);
    if (!a) return [];
    const kept = counts[i]?.data?.filter((x) => x.status === 'kept').length;
    return [
      {
        key: t.id,
        color: a.color,
        icon: a.icon,
        label: t.label ?? `${a.place} › ${a.nuance}`,
        active: e.current === a.id,
        empty: kept === 0,
        onPress: () => void e.playAmbiance(a.id),
      },
    ];
  });

  const changeMaster = (delta: number) => {
    const v = stepMaster(e.master, delta);
    void prefs.set(MASTER_KEY, String(v));
    void e.setMaster(v);
  };

  return (
    // Pas de défilement : la grille prend toute la hauteur au-dessus de la barre.
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.grid}>
        <TileGrid tiles={gridTiles} fill />
      </View>
      <SafeAreaView style={styles.bar} edges={['bottom']}>
        <ErrorLine message={e.error} onRetry={() => void e.retry()} onChooseDevice={() => setChoosing(true)} />
        {e.current ? (
          <NowPlaying ambianceId={e.current} uri={e.uri} />
        ) : (
          <Text style={styles.muted}>Touche une tuile pour lancer la musique</Text>
        )}
        <View style={styles.row}>
          <Button
            title="⏯"
            label={e.playing ? 'Pause' : 'Lecture'}
            style={styles.control}
            onPress={() => void e.togglePause()}
          />
          <Button title="⏭" label="Morceau suivant" style={styles.control} onPress={() => void e.next()} />
          <Button title="−" label="Volume moins" style={styles.control} onPress={() => changeMaster(-MASTER_STEP)} />
          <Text style={styles.volume}>{e.master}</Text>
          <Button title="+" label="Volume plus" style={styles.control} onPress={() => changeMaster(MASTER_STEP)} />
        </View>
        <View style={styles.row}>
          <Button title="Toute la bibliothèque" style={styles.flex} onPress={() => setLibrary(true)} />
          <SpotifyAttribution />
        </View>
      </SafeAreaView>
      {library ? (
        <LibraryModal
          onClose={() => setLibrary(false)}
          onPlay={(id) => {
            setLibrary(false);
            void e.playAmbiance(id);
          }}
        />
      ) : null}
      {!e.deviceId || choosing ? (
        <StartSheet
          initialDeviceId={e.deviceId}
          onCancel={e.deviceId ? () => setChoosing(false) : undefined}
          onStart={(id, master) => {
            e.selectDevice(id);
            void e.setMaster(master);
            setChoosing(false);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  grid: { flex: 1, padding: spacing.md },
  bar: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.sm, backgroundColor: colors.surface },
  control: { flex: 1, minHeight: 56 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { color: colors.text, fontSize: 16, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: 16 },
  volume: { color: colors.text, minWidth: 32, textAlign: 'center', fontWeight: '600', fontSize: 16 },
});

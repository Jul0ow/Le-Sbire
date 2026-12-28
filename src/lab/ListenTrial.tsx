import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useListener, useListeningPage, usePosition } from '@/prep/listen/useListener';
import { DeviceMenu } from '@/prep/shared/DeviceMenu';
import { clock } from '@/prep/shared/names';
import { Btn } from '@/prep/ui/Btn';
import { ink, txt } from '@/prep/ui/kit';
import { catalog, type TrackSummary } from '@/spotify/catalog';
import { describeSpotifyError } from '@/spotify/errors';
import { startPosition } from '@/spotify/preview';

/** Le rythme d'un tri mené vite. */
const RAPID_MS = 250;

/** Essai de l'écoute du tri : choisir l'appareil, reculer de 30 s, enchaîner vite. */
export function ListenTrial() {
  useListeningPage();
  const listener = useListener();
  const position = usePosition();
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [at, setAt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    catalog.search('tavern music', ['track']).then(
      (page) => {
        setTracks(page.tracks);
        setAt(0);
        setError(null);
      },
      (e: unknown) => setError(describeSpotifyError(e)),
    );
  const start = (i: number) => {
    const track = tracks[i % tracks.length];
    if (!track) return;
    setAt(i % tracks.length);
    listener.play(track, startPosition(track.durationMs));
  };
  const rapid = () => {
    for (let k = 1; k <= 5; k++) setTimeout(() => start(at + k), k * RAPID_MS);
  };
  const { current, playing } = listener;

  return (
    <View style={styles.box}>
      <Text style={txt.h2}>Écoute pendant le tri</Text>
      <View style={styles.row}>
        <DeviceMenu />
        <Btn title="Chercher 10 morceaux" onPress={() => void load()} />
      </View>
      <View style={styles.row}>
        <Btn title={playing ? 'Pause' : 'Écouter'} disabled={!tracks.length} onPress={() => (current ? listener.toggle() : start(at))} />
        <Btn title="Reculer de 30 s" disabled={!current} onPress={() => listener.back()} />
        <Btn title="Suivant" disabled={!tracks.length} onPress={() => start(at + 1)} />
        <Btn title="Enchaîner 5 morceaux" disabled={!tracks.length} onPress={rapid} />
      </View>
      <Text style={txt.muted}>
        {current ? `Tu dois entendre : ${current.name}, ${current.artist}, à ${clock(position)} sur ${clock(current.durationMs)}` : 'Rien ne joue'}
      </Text>
      {(listener.error ?? error) ? (
        <Text role="alert" style={[txt.note, styles.error]}>
          {listener.error ?? error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, marginBottom: 24, padding: 16, borderWidth: 1, borderColor: ink.line, backgroundColor: ink.page },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  error: { color: ink.gold },
});

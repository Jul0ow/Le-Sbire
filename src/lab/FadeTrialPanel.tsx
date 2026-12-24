import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { describeSpotifyError } from '@/spotify/errors';
import * as player from '@/spotify/player';
import { Button } from '@/ui/Button';

import { runFade, seconds, summarize, volumeEcho, type FadeReport, type TrialDeps } from './fadeTrial';

const STEPS = [5, 10, 16];
const PAUSE_MS = 1500;

/** Essai du fondu Grimoire sur l'appareil choisi. `uris` : idéalement deux morceaux, joués en alternance. */
export function FadeTrialPanel({ deviceId, uris }: { deviceId: string | null; uris: string[] }) {
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const cancelled = useRef(false);
  const turn = useRef(0);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  async function start(steps: number, times: number) {
    if (!deviceId) return;
    const say = (line: string) => !cancelled.current && setLines((l) => [...l, line]);
    const reports: FadeReport[] = [];
    setBusy(true);
    try {
      const device = (await player.getDevices()).find((d) => d.id === deviceId);
      if (!device) return say('Appareil introuvable : actualise la liste');
      const volume = device.volumePercent;
      say(`— ${device.name} (${device.type}), volume ${volume ?? 'inconnu'}`);
      if (!device.supportsVolume || volume === null) return say('Volume non réglable à distance : coupure franche');
      if (volume < 10) return say('Monte le volume à 10 au moins, sinon le fondu ne s’entend pas');

      const deps: TrialDeps = {
        setVolume: (p) => player.setVolume(deviceId, p),
        readVolume: async () => (await player.getDevices()).find((d) => d.id === deviceId)?.volumePercent ?? null,
        switchTrack: () => player.play({ deviceId, uris: [uris[turn.current++ % uris.length]], positionMs: 30_000 }),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        now: () => Date.now(),
        cancelled: () => cancelled.current,
      };
      await deps.switchTrack();
      const echo = await volumeEcho(volume, deps);
      say(
        echo === null
          ? 'Spotify n’annonce pas le nouveau volume. Le fondu part quand même : fie-toi à ton oreille'
          : `Nouveau volume annoncé après ${seconds(echo)}`,
      );
      for (let i = 0; i < times && !cancelled.current; i++) {
        await deps.sleep(PAUSE_MS);
        if (!cancelled.current) reports.push(await runFade(volume, steps, deps));
      }
    } catch (e) {
      say(`Arrêt : ${describeSpotifyError(e)}`);
    } finally {
      if (reports.length) say(summarize(steps, reports));
      if (!cancelled.current) setBusy(false);
    }
  }

  const disabled = busy || !deviceId || uris.length === 0;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Fondu Grimoire (2,5 s en tout)</Text>
      {STEPS.map((n) => (
        <View key={n} style={styles.row}>
          <Button title={`${n} paliers`} disabled={disabled} style={styles.flex} onPress={() => void start(n, 1)} />
          <Button title={`${n} paliers × 10`} disabled={disabled} style={styles.flex} onPress={() => void start(n, 10)} />
        </View>
      ))}
      {lines.map((line, i) => (
        <Text key={i} selectable style={styles.line}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  title: { color: '#F2F2F7', fontWeight: '600' },
  line: { color: '#C7C7D1' },
});

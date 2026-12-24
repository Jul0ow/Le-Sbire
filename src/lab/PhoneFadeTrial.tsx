import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, Text } from 'react-native';

import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';

import { phoneVolume } from '../../modules/phone-volume';
import { runFade, summarize, type FadeReport, type TrialDeps } from './fadeTrial';

/** Le temps d'entendre le morceau suivant entre deux fondus. */
const PAUSE_MS = 4000;
const MIN_STEP = 4;

/** Essai du fondu quand le téléphone joue lui-même (Bluetooth) : on baisse le volume du téléphone. */
export function PhoneFadeTrial() {
  useKeepAwake();
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  const say = (line: string) => {
    if (!cancelled.current) setLines((l) => [...l, line]);
  };

  /** Dit la sortie et le volume, et refuse de partir si l'essai n'apprendrait rien. */
  function ready() {
    const phone = phoneVolume;
    if (!phone) {
      say('Essai possible seulement dans l’app Android');
      return null;
    }
    const s = phone.getState();
    say(`— ${s.bluetooth ? `Bluetooth : ${s.bluetooth}` : 'Aucune enceinte Bluetooth reliée'}, volume ${s.step} sur ${s.max}`);
    if (!s.playing) say('Rien ne joue : lance d’abord une playlist dans Spotify, sur ce téléphone');
    else if (s.fixed) say('Ce téléphone interdit de changer son volume');
    else return { phone, step: s.step };
    return null;
  }

  async function fade(times: number) {
    const go = ready();
    if (!go) return;
    const { phone, step } = go;
    if (step < MIN_STEP) return say(`Monte le volume du téléphone à ${MIN_STEP} crans au moins`);
    const deps: TrialDeps = {
      setVolume: async (v) => phone.setStep(v),
      readVolume: async () => phone.getState().step,
      switchTrack: async () => phone.nextTrack(),
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => Date.now(),
      cancelled: () => cancelled.current,
    };
    const reports: FadeReport[] = [];
    setBusy(true);
    try {
      for (let i = 0; i < times && !cancelled.current; i++) {
        if (i) await deps.sleep(PAUSE_MS);
        // Un palier par cran, à la descente puis à la montée : le plus fin que permet Android.
        if (!cancelled.current) reports.push(await runFade(step, step * 2, deps));
      }
      const end = phone.getState().step;
      if (end !== step) say(`Volume revenu à ${end} au lieu de ${step}`);
    } catch (e) {
      say(`Arrêt : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (reports.length) say(summarize(step * 2, reports));
      if (!cancelled.current) setBusy(false);
    }
  }

  function cut() {
    const go = ready();
    if (!go) return;
    go.phone.nextTrack();
    say('Coupure franche');
  }

  return (
    <ScreenShell title="Essai du fondu en Bluetooth">
      <Text style={styles.text}>
        Relie l’enceinte au téléphone, lance une playlist dans Spotify, règle le volume vers la moitié, puis reviens ici.
      </Text>
      <Button title="Fondu vers le morceau suivant" variant="primary" disabled={busy} onPress={() => void fade(1)} />
      <Button title="Dix fondus de suite" disabled={busy} onPress={() => void fade(10)} />
      <Button title="Coupure franche, pour comparer" disabled={busy} onPress={cut} />
      {lines.map((line, i) => (
        <Text key={i} selectable style={styles.text}>
          {line}
        </Text>
      ))}
      {lines.length ? (
        <Button title="Partager les résultats" onPress={() => void Share.share({ message: lines.join('\n') }).catch(() => {})} />
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({ text: { color: '#C7C7D1', fontSize: 16, marginVertical: 6 } });

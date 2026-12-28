import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ListenTrial } from '@/lab/ListenTrial';
import { FadeTrialPanel } from '@/lab/FadeTrialPanel';
import { useSpotifyLogin } from '@/spotify/auth';
import { describeSpotifyError } from '@/spotify/errors';
import * as player from '@/spotify/player';
import { ScreenShell } from '@/ui/ScreenShell';

const STEPS = 10;
const FADE_MS = 2500;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function Btn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.btn, disabled && styles.off]}>
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

function LabScreen() {
  const { login, ready } = useSpotifyLogin();
  const [devices, setDevices] = useState<player.Device[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [uris, setUris] = useState('');
  const [state, setState] = useState<player.PlaybackState | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** null : pas encore interrogé ; '' : connecté ; sinon, la raison. */
  const [link, setLink] = useState<string | null>(null);
  const fading = useRef(false);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  const run = useCallback(async (fn: () => Promise<void>) => {
    try {
      setError(null);
      await fn();
    } catch (e) {
      setError(describeSpotifyError(e));
    }
  }, []);

  const refreshDevices = () =>
    run(async () => {
      const list = await player.getDevices();
      setDevices(list);
      setDeviceId((cur) => cur ?? list.find((d) => d.isActive)?.id ?? list[0]?.id ?? null);
    });

  useEffect(() => {
    const tick = () => {
      player.getState().then(
        (s) => {
          setState(s);
          setLink('');
        },
        (e) => setLink(describeSpotifyError(e)),
      );
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, []);

  const list = uris.split(',').map((u) => u.trim()).filter(Boolean);
  const playUris = () =>
    run(async () => {
      if (!deviceId) throw new Error('no device selected');
      await player.play({ deviceId, uris: list });
    });

  const fade = async () => {
    if (!deviceId || fading.current) return;
    fading.current = true;
    const original = devices.find((d) => d.id === deviceId)?.volumePercent ?? 100;
    let failure: unknown = null;
    try {
      const delay = FADE_MS / STEPS;
      for (let i = 1; i <= STEPS && !cancelled.current; i++) {
        await player.setVolume(deviceId, 100 - (100 * i) / STEPS);
        await wait(delay);
      }
      for (let i = 1; i <= STEPS && !cancelled.current; i++) {
        await player.setVolume(deviceId, (100 * i) / STEPS);
        await wait(delay);
      }
    } catch (e) {
      failure = e;
    }
    if (failure || cancelled.current) {
      await player.setVolume(deviceId, original).catch(() => {});
    }
    fading.current = false;
    if (failure && !cancelled.current) setError(describeSpotifyError(failure));
  };

  return (
    <ScreenShell title="Laboratoire (spike)">
      <ListenTrial />
      <View style={styles.col}>
        <Btn label="Se connecter à Spotify" onPress={() => run(login)} disabled={!ready} />
        {link === null ? null : (
          <Text style={link ? styles.error : styles.ok}>{link || '✓ Connecté à Spotify'}</Text>
        )}
        <Btn label="Actualiser les appareils" onPress={refreshDevices} />
        {devices.map((d) => (
          <Pressable key={d.id} onPress={() => setDeviceId(d.id)} style={[styles.dev, d.id === deviceId && styles.devSel]}>
            <Text style={styles.text}>
              {d.name} ({d.type}){d.isActive ? ' • actif' : ''}
            </Text>
            <Text style={styles.dim}>
              volume {d.volumePercent ?? '?'} • supports_volume={String(d.supportsVolume)}
            </Text>
          </Pressable>
        ))}
        <TextInput
          style={styles.input}
          value={uris}
          onChangeText={setUris}
          placeholder="spotify:track:… (ou 3 URIs séparées par des virgules)"
          placeholderTextColor="#8E8E93"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Btn label="Jouer" onPress={playUris} disabled={!deviceId || !uris.trim()} />
        <Btn label="Fondu 100→0→100" onPress={fade} disabled={!deviceId} />
        <FadeTrialPanel deviceId={deviceId} uris={list} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.text}>État</Text>
        <Text style={styles.dim}>
          {state
            ? `${state.isPlaying ? 'lecture' : 'pause'} • ${state.trackUri ?? '—'}\n` +
              `${Math.round(state.progressMs / 1000)} s / ${Math.round(state.durationMs / 1000)} s • volume ${state.volumePercent ?? '?'}`
            : 'Aucune lecture'}
        </Text>
      </View>
    </ScreenShell>
  );
}

export default function Lab() {
  if (!__DEV__) return <Redirect href="/" />;
  return <LabScreen />;
}

const styles = StyleSheet.create({
  col: { gap: 12 },
  btn: { backgroundColor: '#5E5CE6', padding: 14, borderRadius: 10, alignItems: 'center' },
  off: { opacity: 0.4 },
  btnText: { color: '#fff', fontWeight: '600' },
  dev: { padding: 12, borderRadius: 10, backgroundColor: '#1C1C24' },
  devSel: { borderWidth: 2, borderColor: '#5E5CE6' },
  text: { color: '#F2F2F7' },
  dim: { color: '#8E8E93' },
  input: { backgroundColor: '#1C1C24', color: '#F2F2F7', padding: 12, borderRadius: 10 },
  ok: { color: '#1DB954' },
  error: { color: '#FF6B6B' },
});

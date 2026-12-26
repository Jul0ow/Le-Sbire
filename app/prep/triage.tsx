import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { keys, useAmbiances, useRepo } from '@/data/queries';
import type { Ambiance } from '@/domain/types';
import { GravureThumb } from '@/prep/GravureThumb';
import { MAX_PINNED } from '@/prep/triageStore';
import { useKeyboardShortcuts } from '@/prep/useKeyboardShortcuts';
import { useTriage } from '@/prep/useTriage';
import { SpotifyError } from '@/spotify/client';
import * as player from '@/spotify/player';
import { describeSpotifyError } from '@/spotify/errors';
import { prefs } from '@/spotify/tokenStore';
import { Button } from '@/ui/Button';
import { DevicePicker, LAST_DEVICE_KEY } from '@/ui/DevicePicker';
import { ScreenShell } from '@/ui/ScreenShell';
import { SpotifyAttribution } from '@/ui/SpotifyAttribution';
import { colors, spacing } from '@/ui/theme';

const PINNED_KEY = 'pinnedAmbiances';
const EXCERPT_RATIO = 0.3;
const SEEK_BACK_MS = 30000;

const label = (a: Ambiance) => `${a.place} ${a.nuance}`;

function parsePinned(raw: string | null): string[] {
  try {
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function OtherAmbiances({
  ambiances,
  pinned,
  onPin,
  onUnpin,
  onConfirm,
  onClose,
}: {
  ambiances: Ambiance[];
  pinned: string[];
  onPin(id: string): void;
  onUnpin(id: string): void;
  onConfirm(ids: string[]): void;
  onClose(): void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const groups = useMemo(() => {
    const m = new Map<string, Ambiance[]>();
    ambiances.forEach((a) => m.set(a.place, [...(m.get(a.place) ?? []), a]));
    return [...m.entries()];
  }, [ambiances]);
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Ranger dans…</Text>
          <ScrollView style={styles.sheetList}>
            {groups.map(([place, list]) => (
              <View key={place} style={styles.group}>
                <Text style={styles.place}>{place}</Text>
                {list.map((a) => {
                  const on = selected.includes(a.id);
                  const isPinned = pinned.includes(a.id);
                  return (
                    <View key={a.id} style={styles.row}>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityLabel={label(a)}
                        accessibilityState={{ checked: on }}
                        onPress={() => toggle(a.id)}
                        style={[styles.choice, on && styles.choiceOn]}
                      >
                        <GravureThumb ambiance={a} />
                        <Text style={styles.text}>{a.nuance}</Text>
                      </Pressable>
                      <Button
                        title={isPinned ? 'Désépingler' : 'Épingler'}
                        label={`${isPinned ? 'Désépingler' : 'Épingler'} ${label(a)}`}
                        onPress={() => (isPinned ? onUnpin(a.id) : onPin(a.id))}
                        disabled={!isPinned && pinned.length >= MAX_PINNED}
                      />
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>
          <View style={styles.actions}>
            <Button title="Annuler" onPress={onClose} />
            <Button
              title="Ranger"
              variant="primary"
              disabled={selected.length === 0}
              onPress={() => onConfirm(selected)}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function Triage() {
  const router = useRouter();
  const repo = useRepo();
  const queryClient = useQueryClient();
  const triage = useTriage();
  const { queue, index, targetAmbianceId, pinned } = triage;
  const track = queue[index] ?? null;
  const ambiances = useAmbiances().data ?? [];

  const [deviceId, setDeviceId] = useState<string | null | undefined>(undefined);
  // Pause propre à l'extrait en cours : un nouveau morceau (ou appareil) repart en lecture.
  const [pausedKey, setPausedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showOther, setShowOther] = useState(false);
  const [pinnedLoaded, setPinnedLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    void prefs.get(LAST_DEVICE_KEY).then((id) => alive && setDeviceId(id || null));
    void prefs.get(PINNED_KEY).then((raw) => {
      if (!alive) return;
      triage.setPinned(parsePinned(raw));
      setPinnedLoaded(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pinnedLoaded) void prefs.set(PINNED_KEY, JSON.stringify(pinned));
  }, [pinned, pinnedLoaded]);

  // Oublie l'appareil retenu et rouvre le choix (appareil disparu, ou à la demande).
  const forgetDevice = useCallback(() => {
    setDeviceId(null);
    void prefs.set(LAST_DEVICE_KEY, '');
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      setError(describeSpotifyError(e));
      if (e instanceof SpotifyError && e.kind === 'no_device') forgetDevice();
    },
    [forgetDevice],
  );

  // Extrait : dès qu'un morceau devient courant, on le lance à 30 %.
  const uri = track?.uri;
  const duration = track?.durationMs ?? 0;
  const playKey = `${deviceId}|${uri}`;
  const paused = pausedKey === playKey;
  useEffect(() => {
    if (!uri || !deviceId) return;
    player
      .play({ deviceId, uris: [uri], positionMs: Math.floor(duration * EXCERPT_RATIO) })
      .then(() => setError(null))
      .catch(fail);
  }, [uri, duration, deviceId, fail]);

  const entriesQuery = useQuery({
    queryKey: [...keys.entriesAll, 'track', uri],
    queryFn: () => repo.entriesForTrack(uri as string),
    enabled: !!uri,
  });
  const current = (entriesQuery.data ?? []).filter((e) => e.status === 'kept');
  const currentNames = current
    .map((e) => ambiances.find((a) => a.id === e.ambianceId))
    .filter((a): a is Ambiance => !!a)
    .map(label);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: keys.entriesAll });
    void queryClient.invalidateQueries({ queryKey: keys.toReview });
  };

  const assign = async (ids: string[]) => {
    if (!track || ids.length === 0) return;
    try {
      await triage.assign(ids);
      refresh();
    } catch (e) {
      fail(e);
    }
  };
  const discard = async () => {
    try {
      await triage.discard();
      refresh();
    } catch (e) {
      fail(e);
    }
  };

  const togglePause = () => {
    if (!deviceId) return;
    const op = paused ? player.resume(deviceId) : player.pause(deviceId);
    setPausedKey(paused ? null : playKey);
    op.catch(fail);
  };
  const seekBack = () => {
    if (!deviceId) return;
    player
      .getState()
      .then((s) => player.seek(deviceId, Math.max(0, (s?.progressMs ?? 0) - SEEK_BACK_MS)))
      .catch(fail);
  };

  useKeyboardShortcuts((e) => {
    if (showOther || !track) return;
    if (e.key === ' ') {
      e.preventDefault();
      togglePause();
    } else if (e.key >= '1' && e.key <= '9') {
      const id = pinned[Number(e.key) - 1];
      if (id) void assign([id]);
    } else if (e.key === 'x' || e.key === 'X') {
      void discard();
    } else if (e.key === 'ArrowRight') {
      triage.skip();
    } else if (e.key === 'ArrowLeft') {
      seekBack();
    }
  });

  const pinnedAmbiances = pinned
    .map((id) => ambiances.find((a) => a.id === id))
    .filter((a): a is Ambiance => !!a);
  const targetAmbiance = ambiances.find((a) => a.id === targetAmbianceId);

  if (deviceId === null) {
    return (
      <ScreenShell title="Trier">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.muted}>Choisis l’appareil où écouter les extraits.</Text>
        <DevicePicker onSelect={setDeviceId} />
      </ScreenShell>
    );
  }

  if (!track) {
    return (
      <ScreenShell title="Trier">
        <Text style={styles.done}>{queue.length > 0 ? 'File terminée' : 'File vide'}</Text>
        <Button title="Retour à l'exploration" variant="primary" onPress={() => router.push('/prep/explore' as never)} />
      </ScreenShell>
    );
  }

  return (
    <ScreenShell title="Trier">
      <Text style={styles.muted}>
        {index + 1} / {queue.length}
        {targetAmbiance ? ` · cible : ${label(targetAmbiance)}` : ''}
      </Text>
      <View style={styles.card}>
        {track.imageUrl ? <Image source={{ uri: track.imageUrl }} style={styles.cover} /> : <View style={styles.cover} />}
        <View style={styles.flex}>
          <Text style={styles.title}>{track.name}</Text>
          <Text style={styles.muted}>{track.artist}</Text>
          {currentNames.length > 0 ? (
            <Text style={styles.muted}>Déjà dans : {currentNames.join(', ')}</Text>
          ) : null}
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button title={paused ? 'Reprendre' : 'Pause'} onPress={togglePause} />
        <Button title="−30 s" onPress={seekBack} />
        <Button title="Passer" onPress={() => triage.skip()} />
        <Button title="Écarter" variant="danger" onPress={() => void discard()} />
        <Button title="Changer d’appareil" onPress={forgetDevice} />
      </View>
      <View style={styles.actions}>
        {pinnedAmbiances.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`Ranger dans ${label(a)}`}
            onPress={() => void assign([a.id])}
            style={styles.pin}
          >
            <GravureThumb ambiance={a} />
            <Text style={styles.text}>
              {pinned.indexOf(a.id) + 1} · {label(a)}
            </Text>
          </Pressable>
        ))}
        <Button title="Autre ambiance…" onPress={() => setShowOther(true)} />
      </View>
      <SpotifyAttribution />
      {showOther ? (
        <OtherAmbiances
          ambiances={ambiances}
          pinned={pinned}
          onPin={triage.pin}
          onUnpin={triage.unpin}
          onClose={() => setShowOther(false)}
          onConfirm={(ids) => {
            setShowOther(false);
            void assign(ids);
          }}
        />
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  card: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  cover: { width: 96, height: 96, borderRadius: 8, backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  done: { color: colors.text, fontSize: 22, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pin: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.md },
  sheet: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md, gap: spacing.md, maxHeight: '90%' },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  sheetList: { flexGrow: 0 },
  group: { gap: spacing.xs, marginBottom: spacing.md },
  place: { color: colors.textMuted, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  choiceOn: { borderColor: colors.accent, backgroundColor: colors.border },
});

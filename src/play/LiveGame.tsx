import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { SYNC_MS, useEngine, type EngineState, type Origin } from '@/audio/engine';
import { keys, useAllEntries, useAmbiances, usePatchAmbiance, useRepo } from '@/data/queries';
import { keptCounts } from '@/domain/entries';
import type { Ambiance, Board, Tile } from '@/domain/types';
import { clampOffset } from '@/domain/volume';
import type { DeviceKind } from '@/grimoire/DeviceRow';
import { GameView } from '@/grimoire/GameView';
import { describeSpotifyError } from '@/spotify/errors';
import type { Device } from '@/spotify/player';
import { LAST_DEVICE_KEY, prefs } from '@/spotify/tokenStore';

import { ambianceView } from './ambianceView';
import { MASTER_KEY, parseMaster } from './master';

function kindOf(type: string): DeviceKind {
  const t = type.toLowerCase();
  return t === 'smartphone' || t === 'tablet' ? 'phone' : t === 'computer' ? 'computer' : 'salon';
}

/** Appareils Spotify : reprend celui qui joue, sinon le dernier utilisé. */
function useDevices(engine: EngineState) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { listDevices, selectDevice, setMaster, deviceId } = engine;

  const refresh = useCallback(async () => {
    try {
      const list = await listDevices();
      setDevices(list);
      setError(null);
      return list;
    } catch (e) {
      setError(describeSpotifyError(e));
      return [];
    }
  }, [listDevices]);

  const choose = useCallback(
    (d: Device) => {
      void prefs.set(LAST_DEVICE_KEY, d.id);
      selectDevice(d.id, d.supportsVolume ? d.volumePercent : null);
    },
    [selectDevice],
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      if (deviceId) {
        await refresh();
        return;
      }
      // Volume général de la dernière séance, si l'appareil n'annonce pas le sien.
      const [master, last] = await Promise.all([prefs.get(MASTER_KEY), prefs.get(LAST_DEVICE_KEY)]);
      if (master !== null) await setMaster(parseMaster(master));
      const list = await refresh();
      const found = list.find((d) => d.isActive) ?? list.find((d) => d.id === last);
      if (found) choose(found);
    })();
  }, [refresh, choose, setMaster, deviceId]);

  return { devices, error, refresh, choose };
}

type LiveGameProps = { board: Board; tiles: Tile[] };

/** L'écran de jeu, branché sur la bibliothèque et sur Spotify. */
export function LiveGame({ board, tiles }: LiveGameProps) {
  const qc = useQueryClient();
  const repo = useRepo();
  const engine = useEngine((s) => s);
  const { sync, setMaster } = engine;
  const { devices, error: deviceError, refresh, choose } = useDevices(engine);
  const save = usePatchAmbiance();
  const data = useAmbiances().data;
  const ambiances = useMemo(() => data ?? [], [data]);

  useEffect(() => {
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, SYNC_MS);
    return () => clearInterval(id);
  }, [sync]);

  const entries = useAllEntries().data;
  const counts = useMemo(() => (entries ? keptCounts(entries) : null), [entries]);

  /** Volume relatif en cours de réglage : une relecture au retour dans l'app ne doit pas l'effacer. */
  const [tuning, setTuning] = useState<{ id: string; volumeOffset: number } | null>(null);

  const view = (a: Ambiance, label?: string | null) =>
    ambianceView(tuning?.id === a.id ? { ...a, ...tuning } : a, counts ? (counts[a.id] ?? 0) : undefined, label);

  const boardItems = tiles.flatMap((t) => {
    const a = ambiances.find((x) => x.id === t.ambianceId);
    return a ? [{ ...view(a, t.label), key: t.id }] : [];
  });
  const onBoard = new Set(tiles.map((t) => t.ambianceId));
  const sorted = [...ambiances].sort((a, b) => a.place.localeCompare(b.place) || a.nuance.localeCompare(b.nuance));
  const sections = [
    { title: 'Hors du tableau', items: sorted.filter((a) => !onBoard.has(a.id)).map((a) => view(a)) },
    { title: 'Sur le tableau de la séance', items: sorted.filter((a) => onBoard.has(a.id)).map((a) => view(a)) },
  ].filter((s) => s.items.length > 0);

  const { transition, currentAmbianceId, currentOrigin, deviceId } = engine;
  const current = currentAmbianceId ? { id: currentAmbianceId, origin: currentOrigin } : null;
  const track = entries?.find((e) => e.ambianceId === currentAmbianceId && e.trackUri === engine.currentTrackUri);

  // Sans appareil, le moteur ne peut que le redire : la ligne dédiée dit quoi faire.
  const engineError = deviceId ? engine.error : null;

  /** La séance commence à la première ambiance lancée. */
  const played = useRef(false);

  /** Relancer ce qui joue déjà ne coupe pas la musique : on reprend, et on allume la tuile. */
  const launch = (id: string, origin: Origin) => {
    if (!played.current) {
      played.current = true;
      // Sert à dater le tableau sur PC ; la partie passe avant.
      repo.markPlayed(board.id).catch(() => {});
    }
    if (transition?.to.id === id) return;
    if (transition || id !== currentAmbianceId) return void engine.playAmbiance(id, origin);
    if (origin === 'board') engine.light();
    if (!engine.isPlaying) void engine.togglePause();
  };

  const setRelative = (id: string, value: number) => {
    const volumeOffset = clampOffset(value);
    setTuning({ id, volumeOffset });
    void engine.setOffset(id, volumeOffset);
  };

  return (
    <GameView
      title={board.name}
      board={boardItems}
      library={sections}
      game={{
        current: transition ? transition.from : current,
        target: transition?.to ?? null,
        // Pendant un changement d'ambiance, la musique joue ou va jouer.
        playing: engine.isPlaying || transition !== null,
        device: deviceId ? (devices.find((d) => d.id === deviceId)?.name ?? 'Appareil') : null,
      }}
      volume={engine.master}
      track={track && { title: track.name, artist: track.artist }}
      devices={devices.map((d) => ({ id: d.id, name: d.name, kind: kindOf(d.type) }))}
      error={engineError ?? deviceError ?? (save.isError ? 'Volume relatif non enregistré' : null)}
      onRetry={() => {
        if (engineError) void engine.retry();
        else if (deviceError) void refresh();
        else if (save.variables) save.mutate(save.variables);
      }}
      onLaunch={launch}
      onToggle={() => void engine.togglePause()}
      onNext={() => void engine.next()}
      onVolume={(v) => {
        const master = Math.min(100, Math.max(0, v));
        void prefs.set(MASTER_KEY, String(master));
        void setMaster(master);
      }}
      onRelative={setRelative}
      onRelativeDone={(id) => {
        if (tuning?.id !== id) return;
        const { volumeOffset } = tuning;
        qc.setQueryData<Ambiance[]>(keys.ambiances, (list) => list?.map((a) => (a.id === id ? { ...a, volumeOffset } : a)));
        setTuning(null);
        save.mutate({ id, volumeOffset });
      }}
      onDevice={(id) => {
        const d = devices.find((x) => x.id === id);
        if (d) choose(d);
      }}
      onOpenDevices={() => void refresh()}
    />
  );
}

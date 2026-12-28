import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAllEntries, useAmbiances } from '@/data/queries';
import type { Ambiance, QueueItem } from '@/domain/types';
import { songs } from '@/grimoire/text';
import { SpotifyCredit } from '@/grimoire/SpotifyCredit';
import { startPosition } from '@/spotify/preview';

import { useListener, useListeningPage, usePosition } from '../listen/useListener';
import { Cover } from '../shared/Cover';
import { DeviceMenu } from '../shared/DeviceMenu';
import { clock, fullName, spotifyUrl } from '../shared/names';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { EmptyState } from '../ui/EmptyState';
import { font, ink, txt } from '../ui/kit';
import { PageHeader } from '../ui/PageHeader';
import { isReady, PageStatus } from '../ui/PageStatus';
import { Tip } from '../ui/Tip';
import { UndoBar } from '../ui/UndoBar';
import { FilePanel } from './FilePanel';
import { useSlots } from './pins';
import { asideOf, currentOf, runOf } from './queueStore';
import { useShortcuts } from './shortcuts';
import { useQueue } from './useQueue';

function Gauge({ part, tall }: { part: number; tall?: boolean }) {
  return (
    <View aria-hidden style={[styles.gauge, tall && styles.gaugeHead]}>
      <View style={[styles.fill, { width: `${Math.min(100, Math.round(part * 100))}%` }]} />
    </View>
  );
}

function Progress({ durationMs, active }: { durationMs: number; active: boolean }) {
  const position = usePosition();
  const at = active ? position : startPosition(durationMs);
  return (
    <View style={styles.time}>
      <Text style={[txt.small, styles.number]}>{clock(at)}</Text>
      <Gauge part={durationMs ? at / durationMs : 0} />
      <Text style={[txt.small, styles.number]}>{clock(durationMs)}</Text>
    </View>
  );
}

const plural = (n: number, one: string) => `${n} ${one}${n > 1 ? 's' : ''}`;

/** « 48 morceaux passés en revue : 37 rangés, 6 écartés, 5 passés. » */
export function summaryOf(run: QueueItem[]) {
  const n = (state: QueueItem['state']) => run.filter((q) => q.state === state).length;
  return `${songs(run.length)} ${run.length > 1 ? 'passés' : 'passé'} en revue : ${plural(n('filed'), 'rangé')}, ${plural(n('discarded'), 'écarté')}, ${plural(n('skipped'), 'passé')}.`;
}

export function TriagePage() {
  useListeningPage();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const queue = useQueue();
  const ambiancesQ = useAmbiances();
  const entriesQ = useAllEntries();
  const { slots, setSlots, query: pinsQ, save: pinsSave } = useSlots(ambiancesQ.data);
  const listener = useListener();
  const [mode, setMode] = useState<'file' | 'all' | 'pins'>('file');
  /** La musique suit le tri dès qu'on a écouté ou trié un morceau ; ouvrir la page ne lance rien. */
  const following = useRef(false);

  const { items, fresh, last } = queue;
  const run = runOf(items);
  const current = currentOf(items);
  const uri = current?.uri;
  const active = !!uri && listener.current?.uri === uri;
  const inside = new Set((entriesQ.data ?? []).filter((e) => e.trackUri === uri && e.status === 'kept').map((e) => e.ambianceId));

  const listen = () => {
    if (!current) return;
    following.current = true;
    if (active) listener.toggle();
    else listener.play(current, startPosition(current.durationMs));
  };

  const { play, stop } = listener;
  const wanted = useRef(current);
  useEffect(() => {
    wanted.current = current;
  });
  useEffect(() => {
    if (!following.current) return;
    const next = wanted.current;
    if (next) play(next, startPosition(next.durationMs));
    else stop();
  }, [uri, play, stop]);

  const go = (step: () => void) => {
    following.current = true;
    step();
    if (mode === 'all') setMode('file');
  };
  const file = (a: Ambiance, stay: boolean) => {
    if (stay) queue.fileAndStay(a.id, fullName(a));
    else if (!inside.has(a.id)) go(() => queue.file(a.id, fullName(a)));
  };
  const skip = () => go(queue.skip);
  const discard = () => {
    if (!fresh.length) go(queue.discard);
  };

  useShortcuts((s) => {
    if (s.do === 'close') {
      if (mode === 'file') return false;
      setMode('file');
      return true;
    }
    if (!current || mode === 'pins') return false;
    const pinned = s.do === 'file' ? slots[s.slot - 1] : null;
    if (s.do === 'file') {
      if (pinned) file(pinned, s.stay);
    } else if (s.do === 'discard') discard();
    else if (s.do === 'toggle') listen();
    else if (s.do === 'skip') skip();
    else if (active) listener.back();
    return true;
  });

  const queueQ = {
    isError: !!queue.loadError,
    error: queue.loadError,
    data: queue.loaded || undefined,
    refetch: () => void queue.load(),
  };
  const queries = [queueQ, ambiancesQ, entriesQ, pinsQ];
  if (!isReady(queries)) {
    return (
      <View style={styles.page}>
        <PageHeader title="Trier" />
        <PageStatus queries={queries} loading="Je reprends la file de tri…" />
      </View>
    );
  }

  const ambiances = ambiancesQ.data ?? [];
  const unsaved = queue.unsaved || pinsSave.isError;
  const retry = () => {
    if (queue.unsaved) queue.retry();
    if (pinsSave.isError && pinsSave.variables) pinsSave.mutate(pinsSave.variables);
  };
  const warning = unsaved ? (
    <View role="alert" style={styles.warning}>
      <Text style={[txt.note, styles.warningText]}>Tes derniers gestes ne sont pas encore enregistrés. Ne ferme pas la page.</Text>
      <Chip title="Réessayer" onPress={retry} />
    </View>
  ) : null;

  if (!current) {
    const aside = asideOf(items).length;
    return (
      <View style={styles.page}>
        <PageHeader title="Trier" />
        {warning}
        {run.length ? (
          <EmptyState title="File terminée" text={summaryOf(run)}>
            {aside ? (
              <>
                <Btn kind="primary" title={aside > 1 ? `Reprendre les ${aside} morceaux en attente` : 'Reprendre le morceau en attente'} onPress={queue.resumeAside} />
                <Btn title="Ouvrir la bibliothèque" onPress={() => router.push('/prep/library')} />
              </>
            ) : (
              <Btn kind="primary" title="Ouvrir la bibliothèque" onPress={() => router.push('/prep/library')} />
            )}
            <UndoBar text={last} onPress={queue.undo} />
          </EmptyState>
        ) : (
          <EmptyState
            title={aside ? 'Des morceaux attendent' : 'Rien à trier'}
            text={aside ? `${songs(aside)} ${aside > 1 ? 'attendent' : 'attend'} d’être ${aside > 1 ? 'rangés' : 'rangé'}.` : 'Envoie des morceaux au tri depuis Explorer : ils t’attendront ici, même si tu fermes la page.'}
          >
            {aside ? (
              <Btn kind="primary" title="Reprendre le tri" onPress={queue.resumeAside} />
            ) : (
              <Btn kind="primary" title="Explorer" onPress={() => router.push('/prep/explore')} />
            )}
          </EmptyState>
        )}
      </View>
    );
  }

  const handled = run.filter((q) => q.state !== 'waiting').length;
  const names = ambiances.filter((a) => inside.has(a.id)).map(fullName);
  const playing = active && listener.playing;

  return (
    <View style={styles.split}>
      <View style={styles.page}>
        <PageHeader title="Trier">
          <Text aria-live="polite" aria-label={`Morceau ${handled + 1} sur ${run.length}`} numberOfLines={1} style={styles.position}>
            {`${handled + 1} / ${run.length}`}
          </Text>
          <Gauge tall part={(handled + 1) / run.length} />
          <DeviceMenu />
        </PageHeader>
        {warning}
        {listener.error ? (
          <View role="alert" style={styles.warning}>
            <Text style={[txt.note, styles.warningText]}>{listener.error}</Text>
            <Chip title="Réessayer" onPress={listener.retry} />
          </View>
        ) : null}
        <View style={styles.stage}>
          <Cover
            url={current.imageUrl}
            size={height <= 785 ? 230 : 300}
            href={spotifyUrl(current.uri)}
            label={`Ouvrir ${current.name} sur Spotify`}
          />
          <View style={styles.names}>
            <Tip tip={current.name} lines={2} href={spotifyUrl(current.uri)} style={styles.song} />
            <Tip tip={current.artist} style={[txt.muted, styles.artist]} />
          </View>
          <Progress durationMs={current.durationMs} active={active} />
          <View style={styles.actions}>
            <Btn title="30 s" hint="←" label="Revenir de 30 secondes" disabled={!active} onPress={() => listener.back()} />
            <Btn title={playing ? 'Pause' : active ? 'Reprendre' : 'Écouter'} hint="Espace" style={styles.play} onPress={listen} />
            <Btn title={fresh.length ? 'Suivant' : 'Passer'} hint="→" onPress={skip} />
            <Btn title="Écarter" hint="X" disabled={fresh.length > 0} onPress={discard} />
          </View>
          <Text style={[txt.note, styles.center]}>
            {names.length ? `Déjà dans : ${names.join(', ')}` : 'Dans aucune ambiance pour l’instant'}
          </Text>
          <UndoBar text={last} onPress={() => go(queue.undo)} />
          <SpotifyCredit />
        </View>
      </View>
      <FilePanel
        {...{ slots, ambiances, inside, fresh, mode }}
        onMode={setMode}
        onFile={file}
        onSlots={setSlots}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  position: { flexShrink: 0, fontFamily: font.strong, fontSize: 20, lineHeight: 26, color: ink.text, fontVariant: ['tabular-nums'] },
  gauge: { flex: 1, height: 4, backgroundColor: ink.hover },
  gaugeHead: { flexGrow: 0, flexShrink: 1, flexBasis: 140, minWidth: 40 },
  fill: { height: 4, backgroundColor: ink.muted },
  time: { width: 300, flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { fontVariant: ['tabular-nums'] },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 24 },
  names: { alignItems: 'center', maxWidth: '100%' },
  song: { fontFamily: font.strong, fontSize: 24, lineHeight: 30, textAlign: 'center', color: ink.text },
  artist: { fontSize: 16, lineHeight: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  play: { minWidth: 150 },
  center: { textAlign: 'center' },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 24, backgroundColor: ink.panel, borderBottomWidth: 1, borderBottomColor: ink.line },
  warningText: { flexShrink: 1, color: ink.gold },
});

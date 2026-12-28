import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAllEntries, useAmbiances, usePutEntry, useRemoveEntry } from '@/data/queries';
import { GoneError } from '@/data/repo';
import type { TrackEntry } from '@/domain/types';
import { describeSpotifyError } from '@/spotify/errors';

import { useListener, useListeningPage } from '../listen/useListener';
import { PlayBar } from '../shared/PlayBar';
import { TrackRow } from '../shared/TrackRow';
import { useQueue } from '../triage/useQueue';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { EmptyState } from '../ui/EmptyState';
import { font, ink, txt } from '../ui/kit';
import { PageHeader } from '../ui/PageHeader';
import { isReady, PageStatus } from '../ui/PageStatus';
import { UndoBar } from '../ui/UndoBar';
import { skippedNote, useReview, zappedNote } from './useReview';

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <View role="region" aria-label={title}>
      <Text role="heading" aria-level={2} style={[txt.h2, styles.pad]}>
        {title}
      </Text>
      <Text style={[txt.note, styles.pad, styles.intro]}>{text}</Text>
      {children}
    </View>
  );
}

type Done = { text: string; undo: () => void };

export function ReviewPage() {
  useListeningPage();
  const router = useRouter();
  const queue = useQueue();
  const entries = useAllEntries();
  const ambiances = useAmbiances();
  const { skipped, gone, zapped, count, states } = useReview();
  const put = usePutEntry({ skips: true });
  const remove = useRemoveEntry();
  const { current, stop } = useListener();
  const [done, setDone] = useState<Done[]>([]);
  /** Écritures qui ne sont pas passées, à renvoyer. */
  const [failed, setFailed] = useState<(() => Promise<unknown>)[]>([]);

  const queueQ = {
    isError: !!queue.loadError,
    error: queue.loadError,
    data: queue.loaded || undefined,
    refetch: () => void queue.load(),
  };
  const queries = [queueQ, entries, ambiances];
  if (!isReady(queries)) {
    return (
      <View style={styles.page}>
        <PageHeader title="À revoir" />
        <PageStatus queries={queries} />
      </View>
    );
  }

  const send = (run: () => Promise<unknown>) => {
    // Ambiance supprimée entre-temps : il n'y a plus rien à enregistrer.
    run().catch((e: unknown) => e instanceof GoneError || setFailed((list) => [...list, run]));
  };
  const keep = (e: TrackEntry) => send(() => put.mutateAsync(e));
  const act = (uri: string, text: string, run: () => void, undo: () => void) => {
    if (current?.uri === uri) stop();
    run();
    setDone((list) => [...list, { text, undo }]);
  };
  const last = done[done.length - 1];
  const image = (uri: string) => states.data?.[uri]?.image;

  return (
    <View style={styles.page}>
      <PageHeader title="À revoir">
        {skipped.length ? (
          <Btn
            kind="primary"
            title={skipped.length > 1 ? `Trier ces ${skipped.length} morceaux` : 'Trier ce morceau'}
            onPress={() => {
              queue.sortSkipped();
              router.push('/prep/triage');
            }}
          />
        ) : null}
      </PageHeader>
      {count ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {skipped.length ? (
            <Section title="Passés pendant le tri" text="Tu n’avais pas tranché. Réécoute-les, ou écarte-les tout de suite.">
              {skipped.map((q) => (
                <TrackRow key={q.uri} track={q} note={skippedNote(q)} noteWidth={150}>
                  <Chip
                    title="Écarter"
                    label={`Écarter ${q.name}`}
                    onPress={() =>
                      act(q.uri, 'Morceau écarté', () => queue.setState(q.uri, 'discarded'), () => queue.setState(q.uri, 'skipped'))
                    }
                  />
                </TrackRow>
              ))}
            </Section>
          ) : null}
          {gone.length ? (
            <Section title="Plus disponibles sur Spotify" text="Ils ne se lanceront pas en partie. Trouve-leur un remplaçant.">
              {gone.map((t) => (
                <TrackRow key={t.uri} gone track={{ ...t, durationMs: 0, imageUrl: image(t.uri) }} note={t.why} noteWidth={150}>
                  <Chip
                    title="Remplacer"
                    label={`Chercher un remplaçant à ${t.name}`}
                    onPress={() => router.push({ pathname: '/prep/explore', params: { q: `${t.name} ${t.artist}` } })}
                  />
                  <Chip
                    title="Retirer"
                    label={`Retirer ${t.name}`}
                    onPress={() =>
                      act(
                        t.uri,
                        'Morceau retiré',
                        () => t.entries.forEach((e) => send(() => remove.mutateAsync(e))),
                        () => t.entries.forEach(keep),
                      )
                    }
                  />
                </TrackRow>
              ))}
            </Section>
          ) : null}
          {zapped.length ? (
            <Section title="Zappés en partie" text="Tu es passé au suivant pendant une séance. Garde-les s’ils vont bien à l’ambiance, sinon écarte-les.">
              {zapped.map((e) => (
                <TrackRow
                  key={e.ambianceId + e.trackUri}
                  track={{ ...e, uri: e.trackUri, imageUrl: image(e.trackUri) }}
                  note={zappedNote(e, ambiances.data?.find((a) => a.id === e.ambianceId))}
                  noteWidth={150}
                >
                  <Chip
                    title="Garder"
                    label={`Garder ${e.name}`}
                    onPress={() => act(e.trackUri, 'Morceau gardé', () => keep({ ...e, skipCount: 0 }), () => keep(e))}
                  />
                  <Chip
                    title="Écarter"
                    label={`Écarter ${e.name}`}
                    onPress={() => act(e.trackUri, 'Morceau écarté', () => keep({ ...e, status: 'discarded' }), () => keep(e))}
                  />
                </TrackRow>
              ))}
            </Section>
          ) : null}
        </ScrollView>
      ) : (
        <EmptyState title="Rien à revoir" text="Les morceaux que tu passes pendant le tri arriveront ici.">
          <Btn title="Explorer de nouvelles musiques" onPress={() => router.push('/prep/explore')} />
        </EmptyState>
      )}
      {states.isError ? (
        <View role="alert" style={styles.warning}>
          <Text style={txt.note}>
            Je n’ai pas pu vérifier que tes morceaux sont encore sur Spotify. {describeSpotifyError(states.error)}
          </Text>
          <Chip title="Réessayer" onPress={() => void states.refetch()} />
        </View>
      ) : null}
      <PlayBar>
        {failed.length || queue.unsaved ? (
          <UndoBar
            text="Pas enregistré. Vérifie ta connexion."
            action="Réessayer"
            onPress={() => {
              setFailed([]);
              failed.forEach(send);
              if (queue.unsaved) queue.retry();
            }}
          />
        ) : last ? (
          <UndoBar
            text={last.text}
            onPress={() => {
              last.undo();
              setDone((list) => list.slice(0, -1));
            }}
          />
        ) : null}
      </PlayBar>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minWidth: 0 },
  scroll: { flex: 1 },
  content: { maxWidth: 952, gap: 26, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 24 },
  pad: { marginHorizontal: 8 },
  intro: { marginTop: 2, marginBottom: 8, fontFamily: font.body },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 24, backgroundColor: ink.panel },
});

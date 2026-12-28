import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAllEntries, useAmbiances, useRecoEdits, useSaveRecoEdit } from '@/data/queries';
import { keptCounts } from '@/domain/entries';
import { songs } from '@/grimoire/text';
import type { CollectionSummary, TrackSummary } from '@/spotify/catalog';
import { describeSpotifyError } from '@/spotify/errors';

import { useListeningPage } from '../listen/useListener';
import { Cover } from '../shared/Cover';
import { PlayBar } from '../shared/PlayBar';
import { TrackRow } from '../shared/TrackRow';
import { useQueue } from '../triage/useQueue';
import { AddBtn } from '../ui/AddBtn';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { SearchField } from '../ui/Field';
import { ink, NARROW, txt } from '../ui/kit';
import { PageHeader } from '../ui/PageHeader';
import { isReady, PageStatus } from '../ui/PageStatus';
import { Row } from '../ui/Row';
import { Tip } from '../ui/Tip';
import { Card, cardGrid } from './Card';
import { DetailPanel } from './DetailPanel';
import { pickRecos, placeFor, PLACES, recosWith, type Reco } from './recos';
import { standings, type Standing } from './sendable';
import { playlistKey, useArtists, useMyPlaylists, usePlaylists, useSearch, useSettled, type SearchType } from './useSpotify';

const TYPES: { type: SearchType; title: string }[] = [
  { type: 'all', title: 'Tout' },
  { type: 'track', title: 'Morceaux' },
  { type: 'artist', title: 'Artistes' },
  { type: 'playlist', title: 'Playlists' },
];
const MINE = 'mine';
const ROW = 5;
const NARROW_ROW = 3;

type Goal = ReturnType<typeof pickRecos>[number];
type Picking = { selected: string | null; onPick: (c: CollectionSummary) => void };

function Section({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <View role="region" aria-label={title} style={styles.section}>
      <View style={styles.sectionHead}>
        <Text role="heading" aria-level={2} style={txt.h2}>
          {title}
        </Text>
        {side}
      </View>
      {children}
    </View>
  );
}

const Failure = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => (
  <View role="alert" style={styles.failure}>
    <Text style={[txt.note, styles.gold]}>{describeSpotifyError(error)}</Text>
    <Chip title="Réessayer" onPress={onRetry} />
  </View>
);

const fallback = (r: Reco): CollectionSummary => ({ kind: r.kind, id: r.id, name: r.name, owner: r.owner ?? '', imageUrl: null });

function Recommended({ list, place, selected, onPick }: { list: Goal[]; place: string | null } & Picking) {
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  // Les playlists disparues de Spotify laissent leur place à la suivante.
  const playlists = list.filter((r) => r.kind === 'playlist' && qc.getQueryData(playlistKey(r.id)) !== null);
  const narrow = width <= NARROW;
  const short = narrow ? NARROW_ROW : ROW;
  const shown = !place && !open ? playlists.slice(0, short) : playlists;
  const details = usePlaylists(shown.map((r) => r.id));
  const failed = details.find((d) => d.isError);
  const artists = list.filter((r) => r.kind === 'artist');
  const artistsQ = useArtists(artists.map((r) => r.id));

  if (!list.length) return <Text style={txt.muted}>Plus de recommandation pour ce lieu. Cherches-en une, puis ajoute-la depuis son menu.</Text>;
  return (
    <>
      {playlists.length ? (
        <Section
          title="Playlists pour tes parties"
          side={
            <>
              <Text numberOfLines={1} style={[txt.note, styles.faint, styles.grow]}>
                {narrow ? null : 'Choisies pour le jeu de rôle, tes ambiances vides d’abord'}
              </Text>
              {!place && playlists.length > short ? (
                <Chip title={open ? 'En voir moins' : `Voir les ${playlists.length}`} onPress={() => setOpen(!open)} />
              ) : null}
            </>
          }
        >
          {failed ? (
            <Failure error={failed.error} onRetry={() => details.forEach((d) => d.isError && void d.refetch())} />
          ) : null}
          <View style={cardGrid}>
            {shown.map((r, i) => {
              const c = details[i]?.data ?? fallback(r);
              return (
                <Card
                  key={r.id}
                  name={c.name}
                  image={c.imageUrl}
                  sub={c.count === undefined ? (c.owner || undefined) : songs(c.count)}
                  goal={r.goal.text}
                  selected={selected === r.id}
                  onPress={() => onPick(c)}
                />
              );
            })}
          </View>
        </Section>
      ) : null}
      {artists.length ? (
        <Section title="Artistes à connaître">
          {artistsQ.isError ? <Failure error={artistsQ.error} onRetry={() => void artistsQ.refetch()} /> : null}
          <View style={cardGrid}>
            {artists.map((r) => {
              const c = artistsQ.data?.find((a) => a.id === r.id) ?? fallback(r);
              return (
                <Card key={r.id} name={c.name} image={c.imageUrl} goal={r.goal.text} selected={selected === r.id} onPress={() => onPick(c)} />
              );
            })}
          </View>
        </Section>
      ) : null}
    </>
  );
}

function Mine({ selected, onPick }: Picking) {
  const mine = useMyPlaylists(true);
  if (mine.isPending) return <Text style={txt.muted}>Je lis tes playlists…</Text>;
  if (mine.isError) return <Failure error={mine.error} onRetry={() => void mine.refetch()} />;
  if (!mine.data.length) return <Text style={txt.muted}>Tu n’as pas encore de playlist sur Spotify.</Text>;
  return (
    <Section title="Mes playlists">
      <View style={cardGrid}>
        {mine.data.map((c) => (
          <Card
            key={c.id}
            name={c.name}
            image={c.imageUrl}
            sub={c.count === undefined ? c.owner : songs(c.count)}
            selected={selected === c.id}
            onPress={() => onPick(c)}
          />
        ))}
      </View>
    </Section>
  );
}

type ResultsProps = {
  q: string;
  type: SearchType;
  isKnown: (c: CollectionSummary) => boolean;
  standing: (t: TrackSummary) => Standing;
  onSend: (t: TrackSummary) => void;
  onClear: () => void;
} & Picking;

function Results({ q, type, isKnown, standing, onSend, onClear, selected, onPick }: ResultsProps) {
  const search = useSearch(q, type);
  if (search.isPending) return <Text style={txt.muted}>Je cherche…</Text>;
  if (search.isError && !search.data) return <Failure error={search.error} onRetry={() => void search.refetch()} />;
  const pages = search.data.pages;
  const seen = new Set<string>();
  const tracks = pages.flatMap((p) => p.tracks).filter((t) => !seen.has(t.uri) && seen.add(t.uri));
  const total = pages[0].trackTotal;
  const { artists, playlists } = pages[0];
  const found = type === 'all' ? [...artists.slice(0, 4), ...playlists.slice(0, 6)] : [...artists, ...playlists];
  if (!tracks.length && !found.length) {
    return (
      <View style={styles.nothing}>
        <Text role="heading" aria-level={2} style={txt.h2}>
          Rien à ce nom
        </Text>
        <Text style={txt.muted}>Essaie un lieu ou un instrument, comme « taverne » ou « vielle ».</Text>
        <Btn title="Revenir aux recommandations" onPress={onClear} style={styles.start} />
      </View>
    );
  }
  const left = total - tracks.length;
  return (
    <View style={styles.results}>
      {tracks.length ? (
        <View role="region" aria-label="Morceaux" style={styles.column}>
          <View style={styles.columnHead}>
            <Text role="heading" aria-level={2} style={[txt.h2, styles.grow]}>
              Morceaux
            </Text>
            <Text aria-live="polite" style={[txt.note, styles.faint]}>
              {total > tracks.length ? `${tracks.length} sur ${total}` : ''}
            </Text>
          </View>
          {tracks.map((t) => {
            const { note, free } = standing(t);
            return (
              <TrackRow key={t.uri} track={t} note={note}>
                {free ? <AddBtn label={`Envoyer au tri : ${t.name}`} onPress={() => onSend(t)} /> : null}
              </TrackRow>
            );
          })}
          {search.isError ? <Failure error={search.error} onRetry={() => void search.fetchNextPage()} /> : null}
          {search.hasNextPage && !search.isError ? (
            <Btn
              title={search.isFetchingNextPage ? 'Je cherche…' : `Voir ${Math.min(10, left)} de plus`}
              disabled={search.isFetchingNextPage}
              onPress={() => void search.fetchNextPage()}
              style={[styles.start, styles.next]}
            />
          ) : null}
        </View>
      ) : null}
      {found.length ? (
        <View role="region" aria-label="Artistes et playlists" style={styles.column}>
          <Text role="heading" aria-level={2} style={[txt.h2, styles.columnHead]}>
            {type === 'artist' ? 'Artistes' : type === 'playlist' ? 'Playlists' : 'Artistes et playlists'}
          </Text>
          {found.map((c) => (
            <Row key={c.id} label={c.name} selected={selected === c.id} onPress={() => onPick(c)}>
              <Cover url={c.imageUrl} size={52} />
              <View style={styles.grow}>
                <Tip tip={c.name} style={txt.body} />
                <Tip tip={c.kind === 'artist' ? 'Artiste' : `Playlist${c.owner ? ` · ${c.owner}` : ''}`} style={txt.small} />
              </View>
              {isKnown(c) ? <Text style={txt.small}>recommandé</Text> : null}
            </Row>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ExplorePage() {
  useListeningPage();
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [type, setType] = useState<SearchType>('all');
  const [filter, setFilter] = useState<string | null>(null);
  /** undefined : rien choisi encore, la première recommandation est dépliée. */
  const [choice, setPicked] = useState<CollectionSummary | null | undefined>(params.q ? null : undefined);
  const settled = useSettled(q.trim(), 300);
  const queue = useQueue();
  const ambiancesQ = useAmbiances();
  const entriesQ = useAllEntries();
  const editsQ = useRecoEdits();
  const saveEdit = useSaveRecoEdit();

  const ambiances = ambiancesQ.data;
  const entries = entriesQ.data;
  const { items } = queue;
  const standing = useMemo(() => standings(entries ?? [], ambiances ?? [], items), [entries, ambiances, items]);
  const counts = useMemo(() => keptCounts(entries ?? []), [entries]);

  const recos = useMemo(() => recosWith(editsQ.data ?? []), [editsQ.data]);
  const qc = useQueryClient();
  const first =
    choice === undefined && editsQ.data && ambiances && entries
      ? pickRecos(recos, null, ambiances, counts).find((r) => r.kind === 'playlist' && qc.getQueryData(playlistKey(r.id)) !== null)
      : undefined;
  const [lead] = usePlaylists(first ? [first.id] : []);
  const picked = choice ?? (first ? (lead?.data ?? fallback(first)) : null);

  const queueQ = {
    isError: !!queue.loadError,
    error: queue.loadError,
    data: queue.loaded || undefined,
    refetch: () => void queue.load(),
  };
  const queries = [queueQ, ambiancesQ, entriesQ, editsQ];
  if (!isReady(queries)) {
    return (
      <View style={styles.page}>
        <PageHeader title="Explorer" />
        <PageStatus queries={queries} />
      </View>
    );
  }

  const isKnown = (c: Pick<CollectionSummary, 'kind' | 'id'>) => recos.some((r) => r.kind === c.kind && r.id === c.id);
  const searching = q.trim().length > 0;
  const place = filter === MINE ? null : filter;
  const clear = () => {
    setQ('');
    setType('all');
  };
  // Les résultats prennent la place du panneau ouvert d'office.
  const typeQuery = (text: string) => {
    setQ(text);
    if (choice === undefined) setPicked(null);
  };
  const pick = { selected: picked?.id ?? null, onPick: setPicked };

  return (
    <View style={styles.split}>
      <View style={styles.page}>
        <PageHeader tight title="Explorer">
          <SearchField label="Rechercher sur Spotify" placeholder="Artiste, playlist, morceau" value={q} onChange={typeQuery} style={styles.search} />
        </PageHeader>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View role="group" aria-label="Filtrer" style={styles.chips}>
            {searching ? (
              TYPES.map((t) => <Chip key={t.type} title={t.title} pressed={type === t.type} onPress={() => setType(t.type)} />)
            ) : (
              <>
                <Chip title="Tout" pressed={filter === null} onPress={() => setFilter(null)} />
                {PLACES.map((p) => (
                  <Chip key={p} title={p} pressed={filter === p} onPress={() => setFilter(p)} />
                ))}
                <Chip title="Mes playlists" pressed={filter === MINE} onPress={() => setFilter(MINE)} />
              </>
            )}
          </View>
          {searching ? (
            settled ? (
              <Results
                q={settled}
                type={type}
                isKnown={isKnown}
                standing={standing}
                onSend={(t) => queue.send([t])}
                onClear={clear}
                {...pick}
              />
            ) : null
          ) : filter === MINE ? (
            <Mine {...pick} />
          ) : (
            <Recommended list={pickRecos(recos, place, ambiances ?? [], counts)} place={place} {...pick} />
          )}
        </ScrollView>
        {queue.unsaved || saveEdit.isError ? (
          <View role="alert" style={styles.warning}>
            <Text style={[txt.note, styles.gold]}>Pas encore enregistré. Ne ferme pas la page.</Text>
            <Chip
              title="Réessayer"
              onPress={() => {
                if (queue.unsaved) queue.retry();
                if (saveEdit.isError && saveEdit.variables) saveEdit.mutate(saveEdit.variables);
              }}
            />
          </View>
        ) : null}
        <PlayBar />
      </View>
      {picked ? (
        <DetailPanel
          key={picked.id}
          item={picked}
          recommended={isKnown(picked)}
          standing={standing}
          onSend={queue.send}
          onRecommend={() => {
            setPicked(picked);
            saveEdit.mutate({
              kind: picked.kind,
              id: picked.id,
              name: picked.name,
              owner: picked.owner || null,
              place: placeFor(picked.name),
              hidden: isKnown(picked),
            });
          }}
          onClose={() => setPicked(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  search: { flexGrow: 1, flexShrink: 1, flexBasis: 300, maxWidth: 560 },
  scroll: { flex: 1 },
  content: { gap: 16, paddingTop: 14, paddingHorizontal: 24, paddingBottom: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  grow: { flex: 1, minWidth: 0 },
  faint: { color: ink.faint },
  gold: { flexShrink: 1, color: ink.gold },
  failure: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  results: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 28, rowGap: 20 },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 330, minWidth: 0 },
  columnHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  start: { alignSelf: 'flex-start' },
  next: { marginTop: 10, marginHorizontal: 8 },
  nothing: { gap: 12, maxWidth: 440, paddingVertical: 40, paddingHorizontal: 8 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 24, backgroundColor: ink.panel },
});

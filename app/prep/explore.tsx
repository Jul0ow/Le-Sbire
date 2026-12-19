import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAmbiances, useRepo } from '@/data/queries';
import { getTriageStore } from '@/prep/useTriage';
import { catalog, type CollectionSummary, type TrackSummary } from '@/spotify/catalog';
import { describeSpotifyError } from '@/spotify/errors';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';
import { SpotifyAttribution } from '@/ui/SpotifyAttribution';
import { colors, spacing } from '@/ui/theme';

type Tab = 'playlists' | 'search';
type Results = { tracks: TrackSummary[]; playlists: CollectionSummary[]; albums: CollectionSummary[] };

function Cover({ url }: { url: string | null }) {
  return url ? <Image source={{ uri: url }} style={styles.cover} /> : <View style={styles.cover} />;
}

export default function Explore() {
  const router = useRouter();
  const repo = useRepo();
  const triage = getTriageStore(repo);
  const ambiances = useAmbiances().data ?? [];

  const [tab, setTab] = useState<Tab>('playlists');
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);

  const [q, setQ] = useState('');
  const [searched, setSearched] = useState('');
  const [offset, setOffset] = useState(0);
  const [results, setResults] = useState<Results | null>(null);

  const playlists = useQuery({ queryKey: ['spotify', 'myPlaylists'], queryFn: () => catalog.myPlaylists() });

  const run = async (query: string, from: number) => {
    try {
      const r = await catalog.search(query, from);
      setResults((prev) =>
        from === 0 || !prev
          ? r
          : {
              tracks: [...prev.tracks, ...r.tracks],
              playlists: [...prev.playlists, ...r.playlists],
              albums: [...prev.albums, ...r.albums],
            },
      );
      setSearched(query);
      setOffset(from);
      setError(null);
    } catch (e) {
      setError(describeSpotifyError(e));
    }
  };

  const sendCollection = async (c: CollectionSummary) => {
    try {
      const tracks = await catalog.collectionTracks(c);
      await triage.getState().load(tracks, target ?? undefined);
      setError(null);
      router.push('/prep/triage' as never);
    } catch (e) {
      setError(describeSpotifyError(e));
    }
  };

  const addTrack = (t: TrackSummary) => {
    triage.getState().enqueue([t]);
    setQueued(triage.getState().queue.length - triage.getState().index);
  };

  const Collection = ({ c }: { c: CollectionSummary }) => (
    <View style={styles.row}>
      <Cover url={c.imageUrl} />
      <View style={styles.flex}>
        <Text style={styles.text}>{c.name}</Text>
        <Text style={styles.muted}>{c.kind === 'album' ? 'Album' : 'Playlist'} · {c.owner}</Text>
      </View>
      <Button title="Trier" label={`Trier ${c.name}`} variant="primary" onPress={() => void sendCollection(c)} />
    </View>
  );

  return (
    <ScreenShell title="Explorer">
      <View style={styles.tabs}>
        <Button title="Mes playlists" variant={tab === 'playlists' ? 'primary' : 'ghost'} onPress={() => setTab('playlists')} />
        <Button title="Recherche" variant={tab === 'search' ? 'primary' : 'ghost'} onPress={() => setTab('search')} />
      </View>

      <Text style={styles.muted}>Ambiance cible (facultative)</Text>
      <View style={styles.tabs}>
        <Button title="Aucune" variant={target === null ? 'primary' : 'ghost'} onPress={() => setTarget(null)} />
        {ambiances.map((a) => (
          <Button
            key={a.id}
            title={`${a.place} ${a.nuance}`}
            variant={target === a.id ? 'primary' : 'ghost'}
            onPress={() => setTarget(a.id)}
          />
        ))}
      </View>

      {queued > 0 ? (
        <Button
          title={`Ouvrir la file (${queued})`}
          variant="primary"
          onPress={() => router.push('/prep/triage' as never)}
        />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {tab === 'playlists' ? (
        <View style={styles.list}>
          {playlists.isLoading ? <Text style={styles.muted}>Chargement…</Text> : null}
          {playlists.error ? <Text style={styles.error}>{describeSpotifyError(playlists.error)}</Text> : null}
          {(playlists.data ?? []).map((c) => (
            <Collection key={c.id} c={c} />
          ))}
        </View>
      ) : (
        <View style={styles.list}>
          <TextInput
            accessibilityLabel="Recherche"
            placeholder="Titre, artiste, album…"
            placeholderTextColor={colors.textMuted}
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => q.trim() && void run(q.trim(), 0)}
            style={styles.input}
          />
          <Button title="Chercher" variant="primary" disabled={!q.trim()} onPress={() => void run(q.trim(), 0)} />
          {results?.tracks.map((t) => (
            <View key={t.uri} style={styles.row}>
              <Cover url={t.imageUrl} />
              <View style={styles.flex}>
                <Text style={styles.text}>{t.name}</Text>
                <Text style={styles.muted}>{t.artist}</Text>
              </View>
              <Button title="Ajouter à la file" label={`Ajouter ${t.name} à la file`} onPress={() => addTrack(t)} />
            </View>
          ))}
          {results?.playlists.map((c) => <Collection key={c.id} c={c} />)}
          {results?.albums.map((c) => <Collection key={c.id} c={c} />)}
          {results ? <Button title="Plus de résultats" onPress={() => void run(searched, offset + 10)} /> : null}
        </View>
      )}
      <SpotifyAttribution />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cover: { width: 48, height: 48, borderRadius: 6, backgroundColor: colors.surface },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  input: { backgroundColor: colors.surface, color: colors.text, borderRadius: 8, padding: spacing.sm, borderWidth: 1, borderColor: colors.border },
});

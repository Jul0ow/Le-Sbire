import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Linking, StyleSheet, Text, View } from 'react-native';

import type { CollectionSummary, TrackSummary } from '@/spotify/catalog';
import { describeSpotifyError } from '@/spotify/errors';
import { songs } from '@/grimoire/text';

import { Cover } from '../shared/Cover';
import { spotifyUrl } from '../shared/names';
import { TrackRow } from '../shared/TrackRow';
import { AddBtn } from '../ui/AddBtn';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { font, ink, txt, usePanelWidth } from '../ui/kit';
import { MoreMenu } from '../ui/MoreMenu';
import { Tip } from '../ui/Tip';
import { sentStatus, type Standing } from './sendable';
import { useCollectionTracks } from './useSpotify';

type Props = {
  item: CollectionSummary;
  recommended: boolean;
  standing: (t: TrackSummary) => Standing;
  onSend: (tracks: TrackSummary[]) => () => void;
  onRecommend: () => void;
  onClose: () => void;
};

/** Contenu d'une playlist ou d'un artiste. À monter avec sa clé. */
export function DetailPanel({ item, recommended, standing, onSend, onRecommend, onClose }: Props) {
  const router = useRouter();
  const width = usePanelWidth();
  const query = useCollectionTracks(item);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const { tracks } = query;
  const known = tracks.map(standing);
  const free = tracks.filter((_, i) => known[i].bulk);
  const url = spotifyUrl(`spotify:${item.kind}:${item.id}`);
  const send = (list: TrackSummary[]) => {
    const back = onSend(list);
    setUndo(() => back);
  };

  return (
    <View role="complementary" aria-label={`Détail de ${item.name}`} style={[styles.panel, { width }]}>
      <View style={styles.head}>
        <Cover url={item.imageUrl} size={112} href={url} label={`Ouvrir ${item.name} sur Spotify`} />
        <View style={styles.titles}>
          <Tip tip={item.name} lines={3} href={url} style={styles.name} />
          <Tip
            tip={item.kind === 'artist' ? 'Artiste' : item.owner ? `Playlist de ${item.owner}` : 'Playlist'}
            style={[txt.note, styles.faint]}
          />
        </View>
        <View style={styles.tools}>
          <MoreMenu
            items={[
              { title: recommended ? 'Retirer des recommandations' : 'Ajouter aux recommandations', onPress: onRecommend },
              { title: 'Ouvrir dans Spotify', onPress: () => void Linking.openURL(url) },
            ]}
          />
          <Btn icon title="×" label="Fermer le détail" onPress={onClose} />
        </View>
      </View>

      <View style={styles.send}>
        {query.isPending ? (
          <Text aria-live="polite" style={txt.note}>
            Je lis les morceaux…
          </Text>
        ) : query.isError && !tracks.length ? (
          <View role="alert" style={styles.status}>
            <Text style={[txt.note, styles.grow, styles.gold]}>{describeSpotifyError(query.error)}</Text>
            <Chip title="Réessayer" onPress={() => void query.refetch()} />
          </View>
        ) : (
          <>
            {free.length ? (
              <Btn kind="primary" title={`Envoyer ${songs(free.length)} au tri`} onPress={() => send(free)} />
            ) : tracks.length ? (
              <Btn kind="primary" title="Ouvrir Trier" onPress={() => router.push('/prep/triage')} />
            ) : null}
            <View aria-live="polite" style={styles.status}>
              <Text style={[txt.note, styles.grow]}>{tracks.length ? sentStatus(known) : 'Aucun morceau à écouter ici.'}</Text>
              {undo ? (
                <Chip
                  title="Annuler"
                  onPress={() => {
                    undo();
                    setUndo(null);
                  }}
                />
              ) : null}
            </View>
          </>
        )}
      </View>

      <FlatList
        data={tracks}
        keyExtractor={(t) => t.uri}
        style={styles.list}
        contentContainerStyle={styles.rows}
        initialNumToRender={14}
        renderItem={({ item: t, index }) => (
          <TrackRow track={t} note={known[index].note}>
            {known[index].free ? <AddBtn label={`Envoyer au tri : ${t.name}`} onPress={() => send([t])} /> : null}
          </TrackRow>
        )}
        ListFooterComponent={
          query.hasNextPage ? (
            <Btn
              title={query.isFetchingNextPage ? 'Je lis la suite…' : query.isError ? 'La suite n’est pas venue. Réessayer' : 'Voir d’autres albums'}
              disabled={query.isFetchingNextPage}
              style={styles.more}
              onPress={() => void query.fetchNextPage()}
            />
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexShrink: 0, minHeight: 0, backgroundColor: ink.panel, borderLeftWidth: 1, borderLeftColor: ink.line },
  head: { flexDirection: 'row', gap: 14, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 14 },
  titles: { flex: 1, minWidth: 0, paddingTop: 44 },
  name: { fontFamily: font.strong, fontSize: 18, lineHeight: 23, color: ink.text },
  faint: { marginTop: 3, color: ink.faint },
  tools: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', gap: 6 },
  send: { gap: 8, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: ink.line },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  grow: { flex: 1, minWidth: 0 },
  gold: { color: ink.gold },
  list: { flex: 1 },
  rows: { paddingVertical: 6, paddingHorizontal: 8 },
  more: { margin: 8 },
});

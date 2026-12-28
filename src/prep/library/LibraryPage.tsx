import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAllEntries, useAllTiles, useAmbiances, useBoards, useDeleteAmbiance } from '@/data/queries';
import { keptCounts } from '@/domain/entries';
import { signed, songs } from '@/grimoire/text';

import { fullName, groupByPlace, matches } from '../shared/names';
import { Thumb } from '../shared/Thumb';
import { Btn } from '../ui/Btn';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { SearchField } from '../ui/Field';
import { css, ink, txt } from '../ui/kit';
import { PageHeader } from '../ui/PageHeader';
import { isReady, PageStatus } from '../ui/PageStatus';
import { Row } from '../ui/Row';
import { AmbianceDetail } from './AmbianceDetail';
import { AmbianceForm } from './AmbianceForm';
import { deletionLines, deletionText } from './facts';
import { MergePanel } from './MergePanel';

/** Ce que montre le panneau droit. Un seul à la fois. */
type Panel = { show: 'detail' | 'rename' | 'merge'; id: string } | { show: 'new' } | { show: 'none' };

export function LibraryPage() {
  const queries = [useAmbiances(), useAllEntries(), useBoards(), useAllTiles()] as const;
  const [ambiancesQ, entriesQ, boardsQ, tilesQ] = queries;
  const remove = useDeleteAmbiance();
  const [q, setQ] = useState('');
  const [asked, setPanel] = useState<Panel | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  if (!isReady([...queries])) {
    return (
      <View style={styles.page}>
        <PageHeader title="Bibliothèque" />
        <PageStatus queries={[...queries]} />
      </View>
    );
  }
  const ambiances = ambiancesQ.data ?? [];
  const entries = entriesQ.data ?? [];
  const boards = boardsQ.data ?? [];
  const tiles = tilesQ.data ?? [];
  const counts = keptCounts(entries);
  const groups = groupByPlace(ambiances.filter((a) => matches(a, q)));

  // À l'ouverture, la première ambiance est dépliée.
  const first = groupByPlace(ambiances)[0]?.items[0];
  const panel: Panel = asked ?? (first ? { show: 'detail', id: first.id } : { show: 'none' });
  const current = 'id' in panel ? ambiances.find((a) => a.id === panel.id) : undefined;
  const doomed = ambiances.find((a) => a.id === deleting);
  const openDetail = (id: string) => setPanel({ show: 'detail', id });
  const close = () => setPanel({ show: 'none' });

  const create = (
    <Btn
      kind={panel.show === 'new' || (current && panel.show !== 'detail') ? 'plain' : 'primary'}
      title="Nouvelle ambiance"
      onPress={() => setPanel({ show: 'new' })}
    />
  );

  return (
    <View style={styles.split}>
      <View style={styles.page}>
        <PageHeader title="Bibliothèque">
          {ambiances.length ? (
            <>
              <SearchField label="Rechercher une ambiance" value={q} onChange={setQ} style={styles.search} />
              {create}
            </>
          ) : null}
        </PageHeader>
        {ambiances.length ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {groups.length ? null : <Text style={[txt.muted, styles.none]}>Aucune ambiance à ce nom.</Text>}
            <View style={styles.columns}>
              {groups.map((g) => (
                <View key={g.place} role="region" aria-label={g.place} style={styles.group}>
                  <Text role="heading" aria-level={2} style={[txt.name, styles.place]}>
                    {g.place}
                  </Text>
                  {g.items.map((a) => {
                    const count = counts[a.id] ?? 0;
                    return (
                      <Row key={a.id} selected={current?.id === a.id} onPress={() => openDetail(a.id)}>
                        <Thumb ambiance={a} />
                        <View style={styles.words}>
                          <Text numberOfLines={1} style={txt.name}>
                            {a.nuance || 'sans nuance'}
                          </Text>
                          <Text style={txt.small}>{count ? songs(count) : 'vide'}</Text>
                        </View>
                        {count ? null : <Text style={[txt.small, styles.tag, styles.empty]}>à remplir</Text>}
                        {a.volumeOffset ? <Text style={[txt.small, styles.tag, styles.volume]}>{signed(a.volumeOffset)}</Text> : null}
                      </Row>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <EmptyState title="Ta bibliothèque est vide" text="Crée une première ambiance, puis range ta musique dedans depuis Trier.">
            {create}
          </EmptyState>
        )}
      </View>

      {panel.show === 'new' ? <AmbianceForm ambiances={ambiances} onClose={() => setPanel(null)} onDone={openDetail} /> : null}
      {current && panel.show === 'rename' ? (
        <AmbianceForm key={current.id} ambiances={ambiances} editing={current} onClose={() => openDetail(current.id)} onDone={openDetail} />
      ) : null}
      {current && panel.show === 'merge' ? (
        <MergePanel
          key={current.id}
          source={current}
          {...{ ambiances, entries, counts, boards, tiles }}
          onClose={() => openDetail(current.id)}
          onDone={openDetail}
        />
      ) : null}
      {current && panel.show === 'detail' ? (
        <AmbianceDetail
          key={current.id}
          ambiance={current}
          entries={entries.filter((e) => e.ambianceId === current.id)}
          onRename={() => setPanel({ show: 'rename', id: current.id })}
          onMerge={() => setPanel({ show: 'merge', id: current.id })}
          onDelete={() => setDeleting(current.id)}
          onClose={close}
        />
      ) : null}

      {doomed ? (
        <ConfirmDialog
          title={`Supprimer ${fullName(doomed)}`}
          text={remove.isError ? 'La suppression n’est pas passée, rien n’a changé. Réessaie.' : deletionText(counts[doomed.id] ?? 0)}
          items={deletionLines({ boards, tiles }, doomed.id)}
          confirmLabel="Supprimer"
          busy={remove.isPending}
          onConfirm={() =>
            remove.mutate(doomed.id, {
              onSuccess: () => {
                setDeleting(null);
                close();
              },
            })
          }
          onCancel={() => {
            remove.reset();
            setDeleting(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  search: { width: 240 },
  scroll: { flex: 1 },
  content: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 },
  columns: css({ display: 'block', columnWidth: 210, columnGap: 16 }),
  group: css({ breakInside: 'avoid', paddingBottom: 12 }),
  place: { marginTop: 8, marginHorizontal: 8, marginBottom: 4, color: ink.muted },
  words: { flex: 1, minWidth: 0 },
  tag: { flexShrink: 0, paddingHorizontal: 6, lineHeight: 19, borderWidth: 1, borderRadius: 2 },
  empty: { color: ink.gold, borderColor: ink.lineHover, borderStyle: 'dashed' },
  volume: { color: ink.muted, borderColor: ink.line, fontVariant: ['tabular-nums'] },
  none: { marginVertical: 12, marginHorizontal: 8 },
});

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMergeAmbiances } from '@/data/queries';
import { plain } from '@/domain/plain';
import type { Ambiance, Board, Tile, TrackEntry } from '@/domain/types';

import { useDrafts } from '../boards/draft';
import { fullName, groupByPlace, matches } from '../shared/names';
import { Thumb } from '../shared/Thumb';
import { Btn } from '../ui/Btn';
import { SearchField } from '../ui/Field';
import { ink, RADIUS, txt } from '../ui/kit';
import { Row } from '../ui/Row';
import { SidePanel } from '../ui/SidePanel';
import { mergeLines } from './facts';

type Props = {
  source: Ambiance;
  ambiances: Ambiance[];
  entries: TrackEntry[];
  counts: Record<string, number>;
  boards: Board[];
  tiles: Tile[];
  onClose: () => void;
  onDone: (id: string) => void;
};

/** On choisit l'ambiance à garder ; les conséquences s'affichent avant de valider. */
export function MergePanel({ source, ambiances, entries, counts, boards, tiles, onClose, onDone }: Props) {
  const merge = useMergeAmbiances();
  const mergeDrafts = useDrafts((s) => s.merge);
  const [q, setQ] = useState('');
  const [targetId, setTargetId] = useState<string | null>(null);
  const target = ambiances.find((a) => a.id === targetId);
  const near = (a: Ambiance) => Number(plain(a.place) !== plain(source.place));
  const rows = groupByPlace(ambiances.filter((a) => a.id !== source.id && matches(a, q)))
    .flatMap((g) => g.items)
    .sort((a, b) => near(a) - near(b));

  return (
    <SidePanel
      title="Fusionner"
      onClose={onClose}
      footer={
        <>
          {target ? (
            <View aria-live="polite" style={styles.flow}>
              {mergeLines({ boards, tiles }, entries, source, target).map((line) => (
                <Text key={line} style={txt.muted}>
                  {line}
                </Text>
              ))}
            </View>
          ) : null}
          {merge.isError ? (
            <Text role="alert" style={[txt.muted, styles.alert]}>
              La fusion n’est pas passée, rien n’a changé. Réessaie.
            </Text>
          ) : null}
          <Btn
            kind="primary"
            title={target ? `Fusionner dans ${fullName(target)}` : 'Choisis une ambiance'}
            disabled={!target || merge.isPending}
            onPress={() => {
              // Par la promesse : le panneau disparaît avec l'ambiance fusionnée, et ses rappels avec lui.
              if (!target) return;
              merge.mutateAsync({ sourceId: source.id, targetId: target.id }).then(
                () => {
                  mergeDrafts(source.id, target.id);
                  onDone(target.id);
                },
                () => {},
              );
            }}
          />
        </>
      }
    >
      <Text style={txt.muted}>
        Choisis l’ambiance à garder. {fullName(source)} y sera versée, puis disparaîtra.
      </Text>
      <SearchField label="Rechercher l’ambiance à garder" value={q} onChange={setQ} style={styles.search} />
      <ScrollView style={styles.list}>
        {rows.map((a) => (
          <Row key={a.id} selected={a.id === targetId} onPress={() => setTargetId(a.id)}>
            <Thumb ambiance={a} />
            <View style={styles.words}>
              <Text numberOfLines={1} style={txt.name}>
                {a.place}
              </Text>
              <Text numberOfLines={1} style={[txt.small, styles.nuance]}>
                {a.nuance}
              </Text>
            </View>
            <Text style={txt.small}>{counts[a.id] || 'vide'}</Text>
          </Row>
        ))}
        {rows.length ? null : <Text style={[txt.muted, styles.none]}>Aucune ambiance à ce nom.</Text>}
      </ScrollView>
    </SidePanel>
  );
}

const styles = StyleSheet.create({
  search: { flexShrink: 0 },
  list: { flex: 1, marginHorizontal: -8 },
  words: { flex: 1, minWidth: 0 },
  nuance: { color: ink.muted },
  none: { margin: 8 },
  flow: { gap: 2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: RADIUS, backgroundColor: ink.page },
  alert: { color: ink.gold },
});

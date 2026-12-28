import { Image } from 'expo-image';
import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_TILES, MIN_TILES } from '@/data/repo';
import type { Ambiance, Board, Tile } from '@/domain/types';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { fieldTint } from '@/grimoire/Lettrine';
import { Title } from '@/grimoire/Title';
import { tileLayout } from '@/grimoire/TileGrid';

import { when } from '../shared/when';
import { font, ink, isHovered, RADIUS, txt } from '../ui/kit';
import { MoreMenu, type MenuItem } from '../ui/MoreMenu';

const MINI = { width: 96, height: 156 };
const GAP = 3;
/** Cases montrées tant que le tableau est incomplet. */
const HOLES = 6;

function Mini({ ambiances }: { ambiances: (Ambiance | undefined)[] }) {
  const n = ambiances.length;
  const holes = n < MIN_TILES ? HOLES - n : 0;
  return (
    <View aria-hidden style={styles.mini}>
      {tileLayout(n + holes, MINI.width, MINI.height, GAP).map((cell, i) => {
        const a = ambiances[i];
        const motif = a ? motifOf(a) : 'autre';
        const { image } = pictureOf(motif);
        return (
          <View key={i} style={[styles.cell, cell, i < n ? { backgroundColor: fieldTint(motif) } : styles.hole]}>
            {image ? <Image source={image} contentFit="cover" contentPosition={{ left: '50%', top: '30%' }} style={styles.image} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Dernière chose arrivée au tableau. */
export function lastTouch({ createdAt, updatedAt, playedAt }: Board, now?: Date): string {
  const at = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0);
  if (playedAt && at(playedAt) >= at(updatedAt)) return `Jouée ${when(playedAt, now)}`;
  if (updatedAt && at(updatedAt) - at(createdAt) > 5000) return `Modifié ${when(updatedAt, now)}`;
  return createdAt ? `Créé ${when(createdAt, now)}` : '';
}

type Props = { board: Board; tiles: Tile[]; ambiances: Ambiance[]; menu: MenuItem[] };

export function BoardCard({ board, tiles, ambiances, menu }: Props) {
  const missing = MIN_TILES - tiles.length;
  const touched = lastTouch(board);
  return (
    <View role="article" style={styles.card}>
      <Link href={`/prep/board/${board.id}` as Href} asChild>
        <Pressable role="link" accessibilityLabel={`Ouvrir ${board.name}`} style={styles.hit}>
          {(s) => (
            <View style={[styles.inner, isHovered(s) && styles.hover]}>
              <Mini ambiances={tiles.map((t) => ambiances.find((a) => a.id === t.ambianceId))} />
              <View style={styles.words}>
                <Title size={19} level={2} lines={3} style={styles.name}>
                  {board.name}
                </Title>
                <Text style={[txt.note, styles.count]}>{`${tiles.length} sur ${MAX_TILES} ambiances`}</Text>
                {missing > 0 ? <Text style={[txt.note, styles.missing]}>{`Il en manque ${missing} pour l’activer`}</Text> : null}
                <View style={styles.foot}>
                  {board.isActive ? <Text style={[txt.note, styles.active]}>Actif pour la séance</Text> : null}
                  {touched ? <Text style={txt.small}>{touched}</Text> : null}
                </View>
              </View>
            </View>
          )}
        </Pressable>
      </Link>
      <View style={styles.more}>
        <MoreMenu quiet label={`Autres actions : ${board.name}`} items={menu} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minHeight: 188 },
  hit: { flex: 1, borderRadius: RADIUS },
  inner: { flex: 1, flexDirection: 'row', gap: 16, padding: 12, paddingRight: 52, borderRadius: RADIUS, backgroundColor: ink.panel, boxShadow: `inset 0 0 0 1px ${ink.line}` },
  hover: { backgroundColor: ink.hover, boxShadow: `inset 0 0 0 1px ${ink.lineHover}` },
  mini: { width: MINI.width + 8, height: MINI.height + 8, flexShrink: 0, borderRadius: 7, backgroundColor: ink.page, boxShadow: `0 0 0 1px ${ink.line}` },
  cell: { position: 'absolute', margin: 4, borderRadius: 2, overflow: 'hidden' },
  hole: { borderWidth: 1, borderStyle: 'dashed', borderColor: ink.line },
  image: { flex: 1, filter: [{ brightness: 1.2 }] },
  words: { flex: 1, minWidth: 0, paddingVertical: 4 },
  name: { fontFamily: font.title, fontSize: 19, lineHeight: 23, color: ink.text },
  count: { marginTop: 6 },
  missing: { color: ink.gold },
  foot: { marginTop: 'auto' },
  active: { fontFamily: font.strong, color: ink.selected },
  more: { position: 'absolute', right: 8, top: 8 },
});

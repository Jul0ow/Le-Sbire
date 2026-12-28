import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Ambiance } from '@/domain/types';

import { fullName, groupByPlace, matches } from '../shared/names';
import { Thumb } from '../shared/Thumb';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { SearchField } from '../ui/Field';
import { ink, isHovered, NARROW, RADIUS, txt } from '../ui/kit';
import { Row } from '../ui/Row';
import { Kbd } from '../ui/Kbd';
import { PinCard } from './PinCard';
import { PinsPanel } from './PinsPanel';
import type { Slots } from './pins';

type Props = {
  slots: Slots;
  ambiances: Ambiance[];
  /** Ambiances qui contiennent déjà le morceau. */
  inside: Set<string>;
  /** Parmi elles, celles où on vient de le ranger. */
  fresh: string[];
  mode: 'file' | 'all' | 'pins';
  onMode: (mode: 'file' | 'all' | 'pins') => void;
  onFile: (a: Ambiance, stay: boolean) => void;
  onSlots: (slots: Slots) => void;
};

function AllAmbiances({ slots, ambiances, inside, fresh, onMode, onFile }: Omit<Props, 'mode' | 'onSlots'>) {
  const [q, setQ] = useState('');
  const list = groupByPlace(
    ambiances.filter((a) => !slots.includes(a) && (!inside.has(a.id) || fresh.includes(a.id)) && matches(a, q)),
  ).flatMap((g) => g.items);
  return (
    <>
      <View style={styles.search}>
        <SearchField label="Rechercher une ambiance" value={q} onChange={setQ} autoFocus style={styles.grow} />
        <Btn icon title="×" label="Fermer" onPress={() => onMode('file')} />
      </View>
      <ScrollView style={styles.list}>
        {list.map((a) => (
          <Row key={a.id} label={`Ranger dans ${fullName(a)}`} selected={fresh.includes(a.id)} onPress={(e) => onFile(a, e.shiftKey)}>
            <Thumb ambiance={a} />
            <Text style={txt.name}>{a.place}</Text>
            <Text numberOfLines={1} style={[txt.note, styles.grow]}>
              {a.nuance}
            </Text>
          </Row>
        ))}
        {list.length ? null : <Text style={[txt.note, styles.none]}>{q ? 'Aucune ambiance à ce nom.' : 'Aucune autre ambiance.'}</Text>}
      </ScrollView>
    </>
  );
}

/** Panneau droit de Trier : les épingles, toutes les autres, ou le réglage des épingles. */
export function FilePanel(p: Props) {
  const { width, height } = useWindowDimensions();
  const { slots, inside, mode, onMode, onFile } = p;
  // 150 px dans la maquette ; moins haut quand la fenêtre l'est.
  const card = height <= 785 ? 128 : 150;
  return (
    <View role="complementary" aria-label="Ranger dans une ambiance" style={[styles.panel, { width: width <= NARROW ? 404 : 440 }]}>
      {mode === 'pins' ? (
        <PinsPanel slots={slots} ambiances={p.ambiances} onChange={p.onSlots} onDone={() => onMode('file')} />
      ) : mode === 'all' ? (
        <AllAmbiances {...p} />
      ) : (
        <>
          <View style={styles.head}>
            <Text style={[txt.muted, styles.grow]}>Range avec les touches 1 à 9</Text>
            <Chip title="Changer les épingles" onPress={() => onMode('pins')} />
          </View>
          <View style={styles.grid}>
            {slots.map((a, i) => {
              const on = !!a && inside.has(a.id);
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={
                    a
                      ? `Ranger dans ${fullName(a)}, touche ${i + 1}${on ? ', déjà dedans' : ''}`
                      : `Touche ${i + 1}, libre. Changer les épingles`
                  }
                  aria-pressed={on}
                  onPress={(e) => {
                    if (a) onFile(a, !!(e.nativeEvent as unknown as { shiftKey?: boolean } | undefined)?.shiftKey);
                    else onMode('pins');
                  }}
                  style={(s) => [styles.pin, isHovered(s) && styles.hover, on && styles.on]}
                >
                  <PinCard ambiance={a} slot={i + 1} height={card} />
                </Pressable>
              );
            })}
          </View>
          <View style={styles.tip}>
            <Kbd>Maj</Kbd>
            <Text style={txt.small}>+ touche ou clic : ranger sans quitter le morceau</Text>
          </View>
          <Btn title="Toutes les autres ambiances" onPress={() => onMode('all')} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexShrink: 0, gap: 12, paddingVertical: 18, paddingHorizontal: 16, backgroundColor: ink.panel, borderLeftWidth: 1, borderLeftColor: ink.line },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  grow: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pin: { flexGrow: 1, flexBasis: '30%', maxWidth: '32%', borderRadius: RADIUS },
  hover: { boxShadow: `0 0 0 2px ${ink.lineHover}` },
  on: { boxShadow: `0 0 0 3px ${ink.selected}` },
  tip: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', gap: 8 },
  list: { flex: 1, minHeight: 0 },
  none: { margin: 8 },
});

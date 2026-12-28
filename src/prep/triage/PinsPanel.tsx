import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type HostInstance } from 'react-native';

import type { Ambiance } from '@/domain/types';
import { Title } from '@/grimoire/Title';

import { fullName, groupByPlace, matches } from '../shared/names';
import { Thumb } from '../shared/Thumb';
import { AddBtn } from '../ui/AddBtn';
import { Btn } from '../ui/Btn';
import { startDrag } from '../ui/drag';
import { SearchField } from '../ui/Field';
import { font, ink, isHovered, RADIUS, txt, web } from '../ui/kit';
import { PinCard } from './PinCard';
import { clearSlot, fillSlot, SLOTS, swapSlots, type Slots } from './pins';

type KeyPress = { key: string; preventDefault: () => void };

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

type Props = { slots: Slots; ambiances: Ambiance[]; onChange: (slots: Slots) => void; onDone: () => void };

/** Changer les épingles : échanger deux places ne bouge aucune autre touche. */
export function PinsPanel({ slots, ambiances, onChange, onDone }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const cards = useRef<(HostInstance | null)[]>([]);
  const focusNext = useRef<number | null>(null);
  const full = !slots.includes(null);

  useEffect(() => {
    if (focusNext.current === null) return;
    cards.current[focusNext.current]?.focus();
    focusNext.current = null;
  });

  const apply = (next: Slots) => {
    setPicked(null);
    if (next !== slots) onChange(next);
  };
  const choose = (i: number) => {
    if (picked === null) setPicked(slots[i] ? i : null);
    else if (picked === i) setPicked(null);
    else apply(swapSlots(slots, picked, i));
  };
  const onKey = (i: number, e: KeyPress) => {
    if (!slots[i]) return;
    const step = STEPS[e.key];
    if (step) {
      e.preventDefault();
      if (i + step < 0 || i + step >= SLOTS) return;
      focusNext.current = i + step;
      apply(swapSlots(slots, i, i + step));
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      focusNext.current = i;
      apply(clearSlot(slots, i));
    }
  };

  const others = groupByPlace(ambiances.filter((a) => !slots.includes(a) && matches(a, q))).flatMap((g) => g.items);

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <View style={styles.grow}>
          <Title size={22} level={2} style={styles.title}>
            Épingles
          </Title>
        </View>
        <Btn kind="primary" title="Terminé" onPress={onDone} />
      </View>
      <Text aria-live="polite" style={txt.note}>
        {picked !== null
          ? `Choisis la place à échanger avec la touche ${picked + 1}.`
          : full
            ? 'Glisse une ambiance pour échanger deux places. Retires-en une pour en épingler une autre.'
            : 'Glisse une ambiance pour changer sa touche. Les autres ne bougent pas.'}
      </Text>
      <View style={styles.grid}>
        {slots.map((a, i) => (
          <View
            key={i}
            {...web({
              dataSet: a ? { drop: `pin:${i}`, drag: '' } : { drop: `pin:${i}` },
              onMouseDown: (e: Parameters<typeof startDrag>[0]) =>
                a &&
                startDrag(e, {
                  label: fullName(a),
                  accept: (zone) => zone !== `pin:${i}`,
                  onOver: setOver,
                  onDrop: (zone) => apply(swapSlots(slots, i, Number(zone.slice(4)))),
                }),
            })}
            style={styles.slot}
          >
            <Pressable
              ref={(node) => {
                cards.current[i] = node;
              }}
              accessibilityRole="button"
              accessibilityLabel={`Touche ${i + 1}, ${a ? fullName(a) : 'libre'}`}
              aria-pressed={picked === i}
              onPress={() => choose(i)}
              {...({ onKeyDown: (e: KeyPress) => onKey(i, e) } as object)}
              style={(s) => [
                styles.card,
                isHovered(s) && styles.hover,
                picked === i && styles.picked,
                over === `pin:${i}` && styles.over,
              ]}
            >
              <PinCard ambiance={a} slot={i + 1} height={92} />
            </Pressable>
            {a ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Retirer ${fullName(a)} des épingles`}
                onPress={() => apply(clearSlot(slots, i))}
                {...web({ dataSet: { press: '' } })}
                style={(s) => [styles.off, isHovered(s) && styles.offHover]}
              >
                <Text style={styles.offText}>×</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
      <SearchField label="Rechercher une ambiance à épingler" value={q} onChange={setQ} />
      <ScrollView style={styles.list}>
        {others.map((a) => (
          <View key={a.id} style={styles.row}>
            <Thumb ambiance={a} />
            <Text style={txt.name}>{a.place}</Text>
            <Text numberOfLines={1} style={[txt.note, styles.grow]}>
              {a.nuance}
            </Text>
            <AddBtn label={`Épingler ${fullName(a)}`} disabled={full} onPress={() => apply(fillSlot(slots, a))} />
          </View>
        ))}
        {others.length ? null : (
          <Text style={[txt.note, styles.none]}>{q ? 'Aucune ambiance à ce nom.' : 'Toutes tes ambiances sont épinglées.'}</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, minHeight: 0, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: ink.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: { flexGrow: 1, flexBasis: '30%', maxWidth: '32%' },
  card: { borderRadius: RADIUS },
  hover: { boxShadow: `0 0 0 2px ${ink.lineHover}` },
  picked: { boxShadow: `0 0 0 3px ${ink.selected}` },
  over: { outlineWidth: 2, outlineStyle: 'dashed', outlineColor: ink.selected, outlineOffset: 2 },
  off: { position: 'absolute', right: 6, top: 6, width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ink.line, borderRadius: RADIUS, backgroundColor: 'rgba(26,15,7,0.9)' },
  offHover: { borderColor: ink.selected },
  offText: { fontFamily: font.body, fontSize: 16, lineHeight: 18, color: ink.text },
  list: { flex: 1, minHeight: 0, marginHorizontal: -8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 5, paddingHorizontal: 8 },
  none: { margin: 8 },
});

import { useEffect, useRef } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';

import type { Ambiance } from '@/domain/types';
import { AmbianceTile } from '@/grimoire/AmbianceTile';
import { NowPlayingBar } from '@/grimoire/NowPlayingBar';
import { ScreenHeader } from '@/grimoire/ScreenHeader';
import { tileLayout } from '@/grimoire/TileGrid';
import { ambianceView } from '@/play/ambianceView';

import { fullName } from '../shared/names';
import { startDrag } from '../ui/drag';
import { ink, txt, web } from '../ui/kit';
import { isFull, contains, type DraftTile } from './draft';

const PHONE = { width: 390, height: 844 };
const GRID = { width: 366, height: 580 };

/** L'écran du téléphone, réduit pour tenir dans la fenêtre. */
export function phoneScale(windowHeight: number) {
  if (windowHeight <= 745) return 0.67;
  if (windowHeight <= 785) return 0.72;
  return windowHeight < 880 ? 0.77 : 0.88;
}

type KeyPress = { key: string; preventDefault: () => void };

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 };
const nothing = () => {};

/** Partie montrée mais pas utilisable : ni clic, ni tabulation. */
const inert = (node: HostInstance | null) => (node as unknown as Element | null)?.setAttribute?.('inert', '');

type Props = {
  title: string;
  tiles: DraftTile[];
  ambiances: Ambiance[];
  counts: Record<string, number>;
  selected: number | null;
  /** Zone survolée pendant un glisser. */
  over: string | null;
  onOver: (zone: string | null) => void;
  onSelect: (i: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (i: number) => void;
};

/** Numéro de tuile d'une zone de dépôt ; le reste du téléphone compte comme la fin. */
export const indexOfZone = (zone: string, count: number) => (zone.startsWith('tile:') ? Number(zone.slice(5)) : count);

/** Accepte une ambiance venue de la liste. */
export const canInsert = (tiles: DraftTile[], ambianceId: string) => () => !isFull(tiles) && !contains(tiles, ambianceId);

export function PhonePreview({ title, tiles, ambiances, counts, selected, over, onOver, onSelect, onMove, onRemove }: Props) {
  const k = phoneScale(useWindowDimensions().height);
  const slots = useRef<(HostInstance | null)[]>([]);
  const focusNext = useRef<number | null>(null);
  const cells = tileLayout(tiles.length, GRID.width, GRID.height);

  // La tuile déplacée au clavier garde le focus.
  useEffect(() => {
    if (focusNext.current === null) return;
    const slot = slots.current[focusNext.current] as unknown as Element | null;
    slot?.querySelector?.<HTMLElement>('button')?.focus({ preventScroll: true });
    focusNext.current = null;
  });

  const onKey = (i: number, e: KeyPress) => {
    const step = STEPS[e.key];
    if (step) {
      e.preventDefault();
      if (i + step < 0 || i + step >= tiles.length) return;
      focusNext.current = i + step;
      onMove(i, i + step);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      focusNext.current = Math.min(i, tiles.length - 2);
      onRemove(i);
    }
  };

  return (
    <View {...web({ dataSet: { drop: 'phone' } })} style={[styles.case, { width: PHONE.width * k, height: PHONE.height * k }]}>
      <View style={[styles.screen, { transform: [{ scale: k }] }]}>
        <View ref={inert} style={styles.quiet}>
          <ScreenHeader title={title} device="Salon" onDevice={nothing} />
        </View>
        <View style={styles.grid}>
          {tiles.map((t, i) => {
            const a = ambiances.find((x) => x.id === t.ambianceId);
            if (!a) return null;
            const { left, top, width, height } = cells[i];
            const { wideImagePosition, imagePosition, nuance: _, id: _id, ...view } = ambianceView(a, counts[a.id] ?? 0, t.label);
            return (
              <View
                key={t.uid}
                ref={(node) => {
                  slots.current[i] = node;
                }}
                role="group"
                aria-label={`Tuile ${i + 1} sur ${tiles.length} : ${fullName(a)}`}
                {...({ onKeyDown: (e: KeyPress) => onKey(i, e) } as object)}
                {...web({
                  dataSet: { drop: `tile:${i}`, drag: '' },
                  onMouseDown: (e: Parameters<typeof startDrag>[0]) =>
                    startDrag(e, {
                      label: fullName(a),
                      accept: (zone) => zone !== `tile:${i}`,
                      onOver,
                      onDrop: (zone) => onMove(i, Math.min(indexOfZone(zone, tiles.length), tiles.length - 1)),
                    }),
                })}
                style={[
                  styles.slot,
                  { left, top, width, height },
                  i === selected && styles.selected,
                  over === `tile:${i}` && styles.over,
                ]}
              >
                <AmbianceTile
                  {...view}
                  imagePosition={(width === GRID.width && wideImagePosition) || imagePosition}
                  width={width}
                  height={height}
                  onPress={() => onSelect(i)}
                />
                {a.nuance ? (
                  <View pointerEvents="none" style={styles.nuance}>
                    <Text numberOfLines={1} style={[txt.note, styles.nuanceText]}>
                      {a.nuance}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        <View ref={inert} style={styles.quiet}>
          <NowPlayingBar
            track={{ title: 'La route des pins noirs', artist: 'Maelis Verrant' }}
            volume={60}
            playing
            inLibrary={false}
            bottomInset={0}
            onVolume={nothing}
            onNext={nothing}
            onToggle={nothing}
            onLibrary={nothing}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  case: { flexShrink: 0, borderRadius: 30, overflow: 'hidden', boxShadow: `0 0 0 1px ${ink.line}, 0 0 0 7px ${ink.panel}` },
  screen: { ...PHONE, paddingTop: 28, backgroundColor: ink.page, transformOrigin: '0 0' },
  quiet: { pointerEvents: 'none' },
  grid: { ...GRID, marginTop: 4, marginHorizontal: 12, marginBottom: 8 },
  slot: { position: 'absolute', borderRadius: 4 },
  selected: { zIndex: 1, boxShadow: `0 0 0 3px ${ink.selected}` },
  over: { zIndex: 2, outlineWidth: 2, outlineStyle: 'dashed', outlineColor: ink.selected, outlineOffset: 2, filter: [{ brightness: 1.25 }] },
  nuance: { position: 'absolute', left: 13, top: 13, maxWidth: '55%', paddingHorizontal: 8, borderRadius: 2, backgroundColor: 'rgba(26,15,7,0.88)', boxShadow: `inset 0 0 0 1px ${ink.lineHover}` },
  nuanceText: { lineHeight: 21, color: ink.gold },
});

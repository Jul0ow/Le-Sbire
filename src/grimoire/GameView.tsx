import { Image, type ImageSource } from 'expo-image';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeviceRow, type DeviceKind } from './DeviceRow';
import { ErrorLine } from './ErrorLine';
import { rowState, tileState, type Lights, type Origin } from './game';
import { Library } from './Library';
import { NowPlayingBar } from './NowPlayingBar';
import { RelativeVolume } from './RelativeVolume';
import { ScreenHeader } from './ScreenHeader';
import { Sheet } from './Sheet';
import { color, space, type } from './theme.generated';
import { TileGrid } from './TileGrid';
import type { FieldId, MotifId } from './types';
import { useBack } from './useBack';

export type GameAmbiance = {
  id: string;
  name: string;
  nuance?: string;
  motif: MotifId;
  field?: FieldId;
  count?: number;
  image?: ImageSource | number;
  imagePosition?: `${number}%`;
  wideImagePosition?: `${number}%`;
  /** Volume relatif. */
  volume?: number;
};

export type GameViewProps = {
  title: string;
  /** De 5 à 8 tuiles ; `key` distingue deux tuiles de la même ambiance. */
  board: (GameAmbiance & { key?: string })[];
  library: { title: string; items: GameAmbiance[] }[];
  game: Lights;
  volume: number;
  track?: { title: string; artist: string };
  devices: { id: string; name: string; kind: DeviceKind }[];
  /** Sans appareil, la ligne le dit toute seule. */
  error?: string | null;
  onRetry?: () => void;
  onLaunch: (id: string, origin: Origin) => void;
  onToggle: () => void;
  onNext: () => void;
  onVolume: (value: number) => void;
  onRelative: (id: string, value: number) => void;
  /** Le réglage du volume relatif est fini. */
  onRelativeDone?: (id: string) => void;
  onDevice: (id: string) => void;
  /** La feuille des appareils s'ouvre : l'occasion d'actualiser la liste. */
  onOpenDevices?: () => void;
};

/** L'écran de jeu, sans savoir d'où viennent les données. */
export function GameView(p: GameViewProps) {
  const insets = useSafeAreaInsets();
  const { game, board, onRelativeDone } = p;
  const [inLibrary, setInLibrary] = useState(false);
  const [sheet, setSheet] = useState<'devices' | { ambiance: string } | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const tunedId = typeof sheet === 'object' ? sheet?.ambiance : undefined;
  const closeSheet = useCallback(() => {
    if (tunedId) onRelativeDone?.(tunedId);
    setSheet(null);
  }, [tunedId, onRelativeDone]);
  const closeLibrary = useCallback(() => setInLibrary(false), []);
  useBack(inLibrary && !sheet, closeLibrary);

  const openDevices = () => {
    p.onOpenDevices?.();
    setSheet('devices');
  };
  const tuned = board.find((a) => a.id === tunedId);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Image source={require('../../assets/grimoire/textures/cuir.jpg')} contentFit="cover" style={styles.fill} />
      <ScreenHeader title={p.title} device={game.device} onDevice={openDevices} />

      <View
        testID="game-area"
        style={styles.area}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      >
        {area.height === 0 ? null : inLibrary ? (
          <Library
            {...area}
            sections={p.library.map((s) => ({
              title: s.title,
              items: s.items.map((a) => ({ ...a, state: rowState(game, a.id) })),
            }))}
            onLaunch={(id) => p.onLaunch(id, 'library')}
          />
        ) : (
          <TileGrid
            {...area}
            tiles={board.map(({ key, id, ...a }) => ({
              ...a,
              id: key ?? id,
              state: tileState(game, id),
              onPress: a.count === 0 ? undefined : () => p.onLaunch(id, 'board'),
              onLongPress: () => setSheet({ ambiance: id }),
            }))}
          />
        )}
      </View>

      {p.error ? (
        <View style={styles.error}>
          <ErrorLine onPress={p.onRetry}>{`${p.error} — touche pour réessayer`}</ErrorLine>
        </View>
      ) : !game.device ? (
        <View style={styles.error}>
          <ErrorLine onPress={openDevices}>Aucun appareil Spotify actif — touche l’enceinte pour en choisir un</ErrorLine>
        </View>
      ) : null}

      <NowPlayingBar
        track={p.track}
        volume={p.volume}
        playing={game.playing}
        inLibrary={inLibrary}
        bottomInset={insets.bottom}
        onVolume={p.onVolume}
        onNext={p.onNext}
        onToggle={p.onToggle}
        onLibrary={() => setInLibrary((v) => !v)}
      />

      {tuned ? (
        <Sheet
          title={tuned.name}
          action={{ label: 'Remettre à 0', onPress: () => p.onRelative(tuned.id, 0) }}
          bottomInset={insets.bottom}
          onClose={closeSheet}
        >
          <RelativeVolume value={tuned.volume ?? 0} onChange={(value) => p.onRelative(tuned.id, value)} />
        </Sheet>
      ) : null}
      {sheet === 'devices' ? (
        <Sheet title="Appareil de lecture" bottomInset={insets.bottom} onClose={closeSheet}>
          {p.devices.length === 0 ? (
            <Text style={styles.hint}>{p.error ?? 'Ouvre Spotify sur l’appareil voulu, puis reviens ici.'}</Text>
          ) : null}
          {p.devices.map(({ id, name, kind }) => (
            <DeviceRow
              key={id}
              name={name}
              kind={kind}
              active={name === game.device}
              onPress={() => {
                p.onDevice(id);
                closeSheet();
              }}
            />
          ))}
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: color.leather },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  area: { flex: 1, minHeight: 0, marginTop: 4, marginHorizontal: space.screen, marginBottom: space.gap },
  error: { marginHorizontal: space.screen, marginBottom: space.gap },
  hint: { ...type.body, color: color.textMuted, paddingVertical: 12 },
});

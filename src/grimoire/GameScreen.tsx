import { Image } from 'expo-image';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeviceRow } from './DeviceRow';
import { ErrorLine } from './ErrorLine';
import { rowState, tileState, type GameState } from './game';
import { Library } from './Library';
import { NowPlayingBar } from './NowPlayingBar';
import { RelativeVolume } from './RelativeVolume';
import { BOARD, DEVICES, OFF_BOARD, sampleTrack, SESSION, START } from './sample';
import { ScreenHeader } from './ScreenHeader';
import { Sheet } from './Sheet';
import { color, space } from './theme.generated';
import { TileGrid } from './TileGrid';
import { useBack } from './useBack';
import { useGame } from './useGame';

type GameScreenProps = { tileCount?: number; start?: GameState };

export function GameScreen({ tileCount = BOARD.length, start = START }: GameScreenProps) {
  const insets = useSafeAreaInsets();
  const [game, dispatch] = useGame(start);
  const [inLibrary, setInLibrary] = useState(false);
  const [sheet, setSheet] = useState<'devices' | { ambiance: string } | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const closeSheet = useCallback(() => setSheet(null), []);
  const closeLibrary = useCallback(() => setInLibrary(false), []);
  useBack(inLibrary && !sheet, closeLibrary);

  const board = BOARD.slice(0, tileCount);
  const all = [...BOARD, ...OFF_BOARD];
  const heard = all.find((a) => a.id === game.current?.id);
  const tuned = typeof sheet === 'object' ? all.find((a) => a.id === sheet?.ambiance) : undefined;
  const rows = (items: typeof all) => items.map((a) => ({ ...a, state: rowState(game, a.id) }));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Image source={require('../../assets/grimoire/textures/cuir.jpg')} contentFit="cover" style={styles.fill} />
      <ScreenHeader title={SESSION} device={game.device} onDevice={() => setSheet('devices')} />

      <View
        testID="game-area"
        style={styles.area}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      >
        {area.height === 0 ? null : inLibrary ? (
          <Library
            {...area}
            sections={[
              { title: 'Hors du tableau', items: rows(OFF_BOARD) },
              { title: 'Sur le tableau de la séance', items: rows(board) },
            ]}
            onLaunch={(id) => dispatch({ type: 'launch', id, origin: 'library' })}
          />
        ) : (
          <TileGrid
            {...area}
            tiles={board.map((a) => ({
              ...a,
              state: tileState(game, a.id),
              volume: game.relative[a.id],
              onPress: () => dispatch({ type: 'launch', id: a.id, origin: 'board' }),
              onLongPress: () => setSheet({ ambiance: a.id }),
            }))}
          />
        )}
      </View>

      {game.device ? null : (
        <View style={styles.error}>
          <ErrorLine>Aucun appareil Spotify actif — touche l’enceinte pour en choisir un</ErrorLine>
        </View>
      )}

      <NowPlayingBar
        track={heard && sampleTrack(heard, game.track)}
        volume={game.volume}
        playing={game.playing}
        inLibrary={inLibrary}
        bottomInset={insets.bottom}
        onVolume={(value) => dispatch({ type: 'volume', value })}
        onNext={() => dispatch({ type: 'next' })}
        onToggle={() => dispatch({ type: 'toggle' })}
        onLibrary={() => setInLibrary((v) => !v)}
      />

      {tuned ? (
        <Sheet
          title={tuned.name}
          action={{ label: 'Remettre à 0', onPress: () => dispatch({ type: 'relative', id: tuned.id, value: 0 }) }}
          bottomInset={insets.bottom}
          onClose={closeSheet}
        >
          <RelativeVolume
            value={game.relative[tuned.id] ?? 0}
            onChange={(value) => dispatch({ type: 'relative', id: tuned.id, value })}
          />
        </Sheet>
      ) : null}
      {sheet === 'devices' ? (
        <Sheet title="Appareil de lecture" bottomInset={insets.bottom} onClose={closeSheet}>
          {DEVICES.map((d) => (
            <DeviceRow
              key={d.name}
              {...d}
              active={d.name === game.device}
              onPress={() => {
                dispatch({ type: 'device', name: d.name });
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
});

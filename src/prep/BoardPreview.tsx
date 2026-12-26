import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GameAmbiance } from '@/grimoire/GameView';
import { color, space } from '@/grimoire/theme.generated';
import { TileGrid } from '@/grimoire/TileGrid';
import { useGrimoireFonts } from '@/grimoire/useGrimoireFonts';

/** Place des tuiles sur le téléphone des maquettes (390 × 844). */
const PHONE = { width: 366, height: 608 };
const MIN_TILES = 5;

/** Le tableau tel qu'il sera en jeu, aux proportions d'un téléphone. */
export function BoardPreview({ tiles }: { tiles: GameAmbiance[] }) {
  const fonts = useGrimoireFonts();
  const [room, setRoom] = useState(0);
  const width = Math.min(room, PHONE.width);
  // Tableau incomplet : les tuiles gardent la taille qu'elles auront à cinq.
  const fullRows = Math.ceil(Math.max(tiles.length, MIN_TILES) / 2);
  const rows = Math.ceil(tiles.length / 2);
  const rowHeight = ((width * PHONE.height) / PHONE.width - space.gap * (fullRows - 1)) / fullRows;
  return (
    <View testID="board-preview" onLayout={(e) => setRoom(e.nativeEvent.layout.width - 2 * space.screen)} style={styles.box}>
      {fonts && width > 0 && rows > 0 ? (
        <View style={styles.still}>
          <TileGrid tiles={tiles} width={width} height={rowHeight * rows + space.gap * (rows - 1)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    maxWidth: PHONE.width + 2 * space.screen,
    padding: space.screen,
    borderRadius: 12,
    backgroundColor: color.leather,
  },
  still: { pointerEvents: 'none' },
});

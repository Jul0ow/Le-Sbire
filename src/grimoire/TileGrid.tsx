import { StyleSheet, View } from 'react-native';

import { AmbianceTile, type AmbianceTileProps } from './AmbianceTile';
import { space } from './theme.generated';

export type GridTile = Omit<AmbianceTileProps, 'width' | 'height'> & {
  id: string;
  /** Cadrage quand la tuile prend toute la largeur. */
  wideImagePosition?: AmbianceTileProps['imagePosition'];
};

/** Deux colonnes qui remplissent la hauteur ; la dernière tuile d'un nombre impair prend toute la largeur. */
export function tileLayout(count: number, width: number, height: number, gap: number = space.gap) {
  const rows = Math.ceil(count / 2);
  const h = (height - gap * (rows - 1)) / rows;
  const half = (width - gap) / 2;
  return Array.from({ length: count }, (_, i) => ({
    left: (i % 2) * (half + gap),
    top: Math.floor(i / 2) * (h + gap),
    width: count % 2 === 1 && i === count - 1 ? width : half,
    height: h,
  }));
}

export function TileGrid({ tiles, width, height }: { tiles: GridTile[]; width: number; height: number }) {
  const cells = tileLayout(tiles.length, width, height);
  return (
    <View accessibilityLabel="Ambiances" style={{ width, height }}>
      {tiles.map(({ id, wideImagePosition, ...tile }, i) => {
        const cell = cells[i];
        const wide = cell.width === width;
        // La lueur de la tuile allumée passe au-dessus de ses voisines.
        const zIndex = !tile.state || tile.state === 'rest' ? 1 : 2;
        return (
          <View key={id} style={[styles.cell, { left: cell.left, top: cell.top, zIndex }]}>
            <AmbianceTile
              {...tile}
              imagePosition={(wide && wideImagePosition) || tile.imagePosition}
              width={cell.width}
              height={cell.height}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ cell: { position: 'absolute' } });

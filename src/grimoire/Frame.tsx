import { memo } from 'react';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { CORNER } from './paths';
import { color } from './theme.generated';

type FrameProps = { width: number; height: number; tint: string };

/** Cadre et écoinçons, au bord d'une tuile ou d'une page. */
export const Frame = memo(function Frame({ width: w, height: h, tint }: FrameProps) {
  const corners = [
    undefined,
    `translate(${w} 0) scale(-1 1)`,
    `translate(0 ${h}) scale(1 -1)`,
    `translate(${w} ${h}) scale(-1 -1)`,
  ];
  return (
    <Svg width={w} height={h} style={{ position: 'absolute' }} pointerEvents="none">
      <Rect x={1} y={1} width={w - 2} height={h - 2} rx={3.5} fill="none" stroke={color.frameDark} strokeWidth={2} />
      <Rect x={2.5} y={2.5} width={w - 5} height={h - 5} rx={2.5} fill="none" stroke={tint} strokeWidth={1.5} />
      <Path
        d={`M29 6H${w - 29}M29 ${h - 6}H${w - 29}M6 29V${h - 29}M${w - 6} 29V${h - 29}`}
        fill="none"
        stroke={tint}
        strokeOpacity={0.6}
      />
      {corners.map((transform, i) => (
        <G key={i} transform={transform}>
          <Path d={CORNER.shade} fill={color.frameDark} />
          {CORNER.lines.map((d) => (
            <Path key={d} d={d} fill="none" stroke={tint} strokeWidth={1.3} strokeLinecap="round" />
          ))}
          <Path d={CORNER.leaf} fill={tint} />
        </G>
      ))}
    </Svg>
  );
});

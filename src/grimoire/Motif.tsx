import Svg, { Path } from 'react-native-svg';

import { ICONS, MOTIFS, type IconName } from './paths';
import type { MotifId } from './types';

export function Motif({ id, stroke }: { id: MotifId; stroke: string }) {
  return (
    <Svg width={48} height={48} style={{ position: 'absolute' }}>
      <Path d={MOTIFS[id]} fill="none" stroke={stroke} strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Icon({ name, tint, size }: { name: IconName; tint: string; size?: number }) {
  const { box, stroke, d } = ICONS[name];
  return (
    <Svg width={size ?? box} height={size ?? box} viewBox={`0 0 ${box} ${box}`}>
      <Path
        d={d}
        fill={stroke ? 'none' : tint}
        stroke={stroke ? tint : 'none'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

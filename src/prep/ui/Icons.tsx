import Svg, { Path } from 'react-native-svg';

import { ink } from './kit';

export const PlayIcon = ({ playing, tint = ink.gold }: { playing: boolean; tint?: string }) => (
  <Svg width={14} height={14} viewBox="0 0 14 14" aria-hidden>
    <Path d={playing ? 'M3 2H5.8V12H3ZM8.2 2H11V12H8.2Z' : 'M3 1.5L12.5 7 3 12.5Z'} fill={tint} />
  </Svg>
);

export const CrossIcon = ({ tint = ink.faint }: { tint?: string }) => (
  <Svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
    <Path d="M2 2L10 10M10 2L2 10" stroke={tint} strokeWidth={1.6} strokeLinecap="round" fill="none" />
  </Svg>
);

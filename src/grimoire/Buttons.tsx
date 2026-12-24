import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from './Motif';
import type { IconName } from './paths';
import { color, radius, shadow, size, type } from './theme.generated';

type RoundButtonProps = {
  icon: 'minus' | 'plus' | 'next';
  label: string;
  diameter?: number;
  /** Sans fond ni anneau. */
  plain?: boolean;
  onPress: () => void;
};

export function RoundButton({ icon, label, diameter = size.round, plain, onPress }: RoundButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        { width: diameter, height: diameter },
        !plain && styles.ringed,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} tint={color.textGold} size={diameter >= size.roundLg ? 26 : undefined} />
    </Pressable>
  );
}

const WAX =
  'M38 2C46 1 50 6 56 8C63 11 67 14 68 22C69 29 73 33 72 40C71 47 67 50 64 56C61 63 55 68 47 69C41 70 38 73 31 72C23 71 20 66 14 62C8 58 3 53 3 45C3 39 1 35 3 28C5 20 10 18 14 12C19 5 29 3 38 2Z';
const WAX_LIGHT =
  'M38 2C46 1 50 6 56 8C63 11 67 14 68 22C62 14 52 8 38 8C24 8 13 17 8 30C6 36 6 42 3 45C3 39 1 35 3 28C5 20 10 18 14 12C19 5 29 3 38 2Z';

/** Sceau de cire : lecture ou pause. */
export function SealButton({ playing, onPress }: { playing: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playing ? 'Mettre en pause' : 'Lire'}
      onPress={onPress}
      style={({ pressed }) => [styles.seal, pressed && styles.pressed]}
    >
      <Svg width={size.seal} height={size.seal} viewBox="0 0 74 74" style={styles.wax}>
        <Path d={WAX} fill={color.wax} />
        <Path d={WAX_LIGHT} fill={color.waxLight} />
        <Circle cx={37} cy={37.5} r={25} fill={color.waxDeep} />
        <Path d="M12.5 41A25 25 0 0 0 61.5 41" fill="none" stroke={color.waxLight} strokeWidth={1.5} />
        <Circle cx={37} cy={37.5} r={21.5} fill="none" stroke={color.waxRing} />
      </Svg>
      <View style={styles.sealIcon}>
        <Icon name={playing ? 'pause' : 'play'} tint={color.onWax} size={28} />
      </View>
    </Pressable>
  );
}

type TextActionProps = { label: string; icon?: IconName; onPress: () => void };

export function TextAction({ label, icon, onPress }: TextActionProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      {icon ? (
        <View aria-hidden>
          <Icon name={icon} tint={color.textGold} />
        </View>
      ) : null}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.97 }] },
  round: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.round },
  ringed: { backgroundColor: color.well, boxShadow: shadow.round },
  seal: { width: size.seal, height: size.seal, alignItems: 'center', justifyContent: 'center' },
  wax: { position: 'absolute' },
  sealIcon: { zIndex: 1 },
  action: { height: size.touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionText: { ...type.action, color: color.textGold },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { color, radius } from './theme.generated';

const BARS = [
  { rest: 0.55, ms: 1100 },
  { rest: 0.95, ms: 850 },
  { rest: 0.7, ms: 1300 },
  { rest: 0.4, ms: 950 },
];

function Bar({ rest, ms, moving }: { rest: number; ms: number; moving: boolean }) {
  const scale = useSharedValue(rest);
  useEffect(() => {
    if (moving) {
      scale.value = 0.35;
      scale.value = withRepeat(withTiming(1, { duration: ms / 2, easing: Easing.inOut(Easing.ease) }), -1, true);
    } else {
      cancelAnimation(scale);
      scale.value = rest;
    }
    return () => cancelAnimation(scale);
  }, [moving, ms, rest, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.value }] }));
  return <Animated.View style={[styles.bar, style]} />;
}

export function Equalizer({ playing }: { playing: boolean }) {
  const reduced = useReducedMotion();
  const moving = playing && !reduced;
  return (
    <View aria-hidden style={styles.box} testID={moving ? 'equalizer-moving' : 'equalizer-still'}>
      {BARS.map((b) => (
        <Bar key={b.ms} {...b} moving={moving} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: radius.chip,
    backgroundColor: color.chip,
    boxShadow: 'inset 0 0 0 1px rgba(226,160,56,0.5)',
  },
  bar: { width: 3, height: 16, backgroundColor: color.amberBright, transformOrigin: 'bottom' },
});

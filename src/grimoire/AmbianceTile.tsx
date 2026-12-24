import { Image, type ImageSource } from 'expo-image';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Equalizer } from './Equalizer';
import { Frame } from './Frame';
import { Lettrine } from './Lettrine';
import { outline } from './outline';
import { describe, signed, splitName } from './text';
import { color, radius, shadow, space, type } from './theme.generated';
import type { FieldId, MotifId, TileState } from './types';
import { VolumeBadge } from './VolumeBadge';

/** Durée d'un fondu, linéaire comme la musique. */
export const FADE_MS = 2500;
const LONG_PRESS_MS = 450;
const SETTLE_MS = 150;
/** En dessous, l'égaliseur toucherait la lettrine : il passe à droite. */
const COMPACT_HEIGHT = 106;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Part d'or d'une ambiance (0 à 1), qui suit son état. */
export function useGilding(state: TileState): SharedValue<number> {
  const lit = state === 'active' || state === 'paused' || state === 'fading';
  // Une tuile sortante ou en pause montée telle quelle part de sa valeur pleine.
  const gilding = useSharedValue(state === 'rest' || state === 'fading' ? 0 : 1);
  const moving = state === 'fading' || state === 'leaving';
  useEffect(() => {
    gilding.value = withTiming(lit ? 1 : 0, { duration: moving ? FADE_MS : SETTLE_MS, easing: Easing.linear });
  }, [gilding, lit, moving]);
  return gilding;
}

function FadeTrace({ width, height, progress }: { width: number; height: number; progress: SharedValue<number> }) {
  const { d, length } = outline(width, height);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }));
  return (
    <Svg width={width} height={height} style={styles.overlay} testID="fade-trace">
      <Path d={d} fill="none" stroke={color.amberTrack} strokeWidth={3.5} />
      <AnimatedPath
        d={d}
        fill="none"
        stroke={color.amberBright}
        strokeWidth={4}
        strokeDasharray={[length, length]}
        animatedProps={animatedProps}
      />
    </Svg>
  );
}

export type AmbianceTileProps = {
  /** Nom complet : la première lettre devient la lettrine. */
  name: string;
  motif: MotifId;
  field?: FieldId;
  /** Précision du nom, affichée avant le nombre de morceaux. */
  nuance?: string;
  /** Absent tant qu'on ne le connaît pas. */
  count?: number;
  image?: ImageSource | number;
  /** Cadrage vertical de la gravure. */
  imagePosition?: `${number}%`;
  state?: TileState;
  /** Volume relatif, de −30 à 30. */
  volume?: number;
  width: number;
  height: number;
  onPress?: () => void;
  onLongPress?: () => void;
};

export function AmbianceTile(props: AmbianceTileProps) {
  const { name, motif, field, nuance, count, image, state = 'rest', volume = 0, width, height } = props;
  const gilding = useGilding(state);
  const playing = state === 'active' || state === 'paused';
  const lit = playing || state === 'leaving';
  const strength = state === 'paused' ? 0.55 : lit ? 1 : 0;
  const ring = useAnimatedStyle(() => ({ opacity: gilding.value * strength }));

  const compact = height < COMPACT_HEIGHT;
  const [initial, rest] = splitName(name);
  const detail = state === 'fading' ? 'en fondu…' : state === 'paused' ? 'en pause' : describe(count, nuance);

  // Une demi-tuile n'a pas la place pour la nuance et le nombre : la nuance distingue, elle passe avant.
  const shown = state !== 'fading' && state !== 'paused' && nuance && count !== 0 ? nuance : detail;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, detail, volume ? `volume ${signed(volume)}` : null].filter(Boolean).join(', ')}
      accessibilityState={{ selected: playing }}
      accessibilityActions={props.onLongPress ? [{ name: 'relativeVolume', label: 'Régler le volume' }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'relativeVolume') props.onLongPress?.();
      }}
      delayLongPress={LONG_PRESS_MS}
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      style={({ pressed }) => [{ width, height }, pressed && styles.pressed]}
    >
      <View style={styles.picture}>
        {image ? (
          <Image
            source={image}
            contentFit="cover"
            contentPosition={{ left: '50%', top: props.imagePosition ?? '45%' }}
            style={styles.overlay}
          />
        ) : null}
        <View style={[styles.overlay, styles.veil]} />
      </View>
      <Frame width={width} height={height} tint={lit ? color.amber : color.bronze} />
      <Animated.View style={[styles.overlay, styles.ring, ring]} />
      {state === 'fading' ? <FadeTrace width={width} height={height} progress={gilding} /> : null}

      <View style={styles.caption}>
        <Lettrine letter={initial} motif={motif} field={field} gilded={gilding} />
        <View style={styles.words}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.name}>
            {rest}
          </Text>
          <Text numberOfLines={1} style={styles.detail}>
            {shown}
          </Text>
        </View>
      </View>
      {volume || playing ? (
        <View pointerEvents="none" style={[styles.top, compact && styles.topCompact]}>
          {playing ? <Equalizer playing={state === 'active'} /> : null}
          <View style={styles.badge}>
            <VolumeBadge value={volume} />
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.97 }] },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  picture: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: radius.tile,
    backgroundColor: color.page,
  },
  veil: {
    backgroundImage: `linear-gradient(180deg, ${color.tileVeilTop} 38%, ${color.tileVeilMid} 63%, ${color.tileVeilBottom} 100%)`,
  },
  ring: { borderRadius: radius.tile, boxShadow: shadow.active },
  caption: {
    position: 'absolute',
    left: space.inset,
    right: 10,
    bottom: space.inset,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.letter,
  },
  words: { flex: 1, minWidth: 0 },
  name: {
    ...type.ambianceName,
    includeFontPadding: false,
    color: color.textStrong,
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  detail: { ...type.detail, color: color.textMuted },
  top: { position: 'absolute', left: space.corner, right: space.corner, top: space.corner, flexDirection: 'row' },
  topCompact: { left: undefined, top: 7, flexDirection: 'row-reverse', gap: 4 },
  badge: { marginLeft: 'auto' },
});

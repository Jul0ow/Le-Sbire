import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { RoundButton, SealButton, TextAction } from './Buttons';
import { VOLUME_STEP } from './game';
import { Parchment } from './Parchment';
import { SpotifyCredit } from './SpotifyCredit';
import { color, size, space, type } from './theme.generated';

/** Filet orné, centré sur le bord haut de la barre. */
function Rule() {
  const line = { fill: 'none', stroke: color.bronzeBright };
  return (
    <View style={styles.rule} pointerEvents="none">
      <Svg width="100%" height={16} viewBox="0 0 390 16" preserveAspectRatio="xMidYMid slice">
        <Path d="M0 8H172M218 8H390" strokeWidth={1.5} {...line} />
        <Path d="M0 11.5H168M222 11.5H390" strokeOpacity={0.45} {...line} />
        <Path d="M195 1.5l6 6.5-6 6.5-6-6.5Z" strokeWidth={1.3} {...line} fill={color.wax} />
        <Path d="M187 8c-4-6-11-5-11-1s6 3 5 0M203 8c4-6 11-5 11-1s-6 3-5 0" strokeWidth={1.3} strokeLinecap="round" {...line} />
      </Svg>
    </View>
  );
}

export type NowPlayingBarProps = {
  /** Absent tant que rien n'a été lancé. */
  track?: { title: string; artist: string };
  volume: number;
  playing: boolean;
  inLibrary: boolean;
  /** Hauteur de la barre de navigation du système. */
  bottomInset: number;
  onVolume: (volume: number) => void;
  onNext: () => void;
  onToggle: () => void;
  onLibrary: () => void;
};

export function NowPlayingBar(p: NowPlayingBarProps) {
  return (
    <View style={[styles.bar, { height: size.bar + p.bottomInset, paddingBottom: 12 + p.bottomInset }]}>
      <Parchment />
      <Rule />
      <Text numberOfLines={1} style={styles.artist}>
        {p.track ? (
          <>
            <Text style={styles.track}>{p.track.title}</Text>
            {` — ${p.track.artist}`}
          </>
        ) : (
          'Touche une ambiance'
        )}
      </Text>
      <View style={styles.controls}>
        <View accessibilityLabel="Volume général" style={styles.volume}>
          <RoundButton icon="minus" label="Baisser le volume" onPress={() => p.onVolume(p.volume - VOLUME_STEP)} />
          <Text accessibilityLiveRegion="polite" style={styles.volumeValue}>
            {p.volume}
          </Text>
          <RoundButton icon="plus" label="Monter le volume" onPress={() => p.onVolume(p.volume + VOLUME_STEP)} />
        </View>
        <View style={styles.playback}>
          <RoundButton icon="next" label="Morceau suivant" diameter={size.next} plain onPress={p.onNext} />
          <SealButton playing={p.playing} onPress={p.onToggle} />
        </View>
      </View>
      <View style={styles.foot}>
        <TextAction
          icon={p.inLibrary ? 'board' : 'library'}
          label={p.inLibrary ? 'Retour au tableau' : 'Toute la bibliothèque'}
          onPress={p.onLibrary}
        />
        <SpotifyCredit />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: 11, paddingHorizontal: space.bar, backgroundColor: color.parchment },
  rule: { position: 'absolute', left: 0, right: 0, top: -8 },
  artist: { ...type.artist, color: color.textMuted },
  track: { ...type.track, color: color.text },
  controls: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  volume: { flexDirection: 'row', alignItems: 'center', marginLeft: -4 },
  volumeValue: { ...type.volumeValue, width: 54, textAlign: 'center', color: color.text, fontVariant: ['tabular-nums'] },
  playback: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  foot: { height: size.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});

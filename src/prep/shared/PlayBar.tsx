import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SpotifyCredit } from '@/grimoire/SpotifyCredit';

import { useListener } from '../listen/useListener';
import { Chip } from '../ui/Chip';
import { PlayIcon } from '../ui/Icons';
import { ink, txt } from '../ui/kit';
import { RoundBtn } from '../ui/RoundBtn';
import { Tip } from '../ui/Tip';
import { Cover } from './Cover';
import { DeviceMenu } from './DeviceMenu';
import { spotifyUrl } from './names';

/** Bas de page : ce qu'on écoute, l'appareil, la mention Spotify. `children` prend la place de l'écoute. */
export function PlayBar({ children }: { children?: ReactNode }) {
  const { current, playing, error, toggle, retry } = useListener();
  return (
    <View role="contentinfo" style={styles.bar}>
      <View style={styles.left}>
        {error ? (
          <View role="alert" style={styles.line}>
            <Text style={[txt.note, styles.error]}>{error}</Text>
            <Chip title="Réessayer" onPress={retry} />
          </View>
        ) : children ? (
          children
        ) : current ? (
          <View style={styles.line}>
            <RoundBtn label={`${playing ? 'Mettre en pause' : 'Écouter'} ${current.name}`} onPress={toggle}>
              <PlayIcon playing={playing} />
            </RoundBtn>
            <Cover url={current.imageUrl} size={40} />
            <View style={styles.words}>
              <Tip tip={current.name} href={spotifyUrl(current.uri)} style={txt.body} />
              <Tip tip={current.artist} style={txt.small} />
            </View>
          </View>
        ) : null}
      </View>
      <DeviceMenu />
      <SpotifyCredit />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 57,
    paddingVertical: 4,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderTopColor: ink.line,
    backgroundColor: ink.panel,
  },
  left: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flexShrink: 1, minWidth: 0 },
  error: { flexShrink: 1, color: ink.gold },
});

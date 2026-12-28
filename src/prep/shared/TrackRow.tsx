import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Listened } from '../listen/listener';
import { useListener } from '../listen/useListener';
import { PlayIcon } from '../ui/Icons';
import { ink, RADIUS, txt } from '../ui/kit';
import { RoundBtn } from '../ui/RoundBtn';
import { Tip } from '../ui/Tip';
import { Cover } from './Cover';
import { clock, spotifyUrl } from './names';

type Props = {
  track: Listened;
  /** Ne se lance pas : disparu de Spotify. */
  gone?: boolean;
  note?: string;
  noteWidth?: number;
  children?: ReactNode;
};

/** Ligne d'un morceau : écouter, pochette, titre, une remarque, puis ses boutons. */
export function TrackRow({ track, gone, note, noteWidth, children }: Props) {
  const { current, playing, play, toggle } = useListener();
  const on = current?.uri === track.uri;
  const live = on && playing;
  return (
    <View style={[styles.row, on && styles.on]}>
      {gone ? (
        <View style={styles.hole} />
      ) : (
        <RoundBtn label={`${live ? 'Mettre en pause' : 'Écouter'} ${track.name}`} onPress={() => (on ? toggle() : play(track))}>
          <PlayIcon playing={live} />
        </RoundBtn>
      )}
      <Cover url={track.imageUrl} size={40} />
      <View style={styles.words}>
        <Tip tip={track.name} href={gone ? undefined : spotifyUrl(track.uri)} style={[txt.body, on && styles.onText]} />
        <Tip tip={gone ? track.artist : `${track.artist} · ${clock(track.durationMs)}`} style={txt.small} />
      </View>
      {note ? (
        <Text numberOfLines={2} style={[txt.small, styles.note, noteWidth ? { width: noteWidth } : null]}>
          {note}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 6, paddingHorizontal: 8, borderRadius: RADIUS },
  on: { backgroundColor: ink.hover },
  onText: { color: ink.selected },
  hole: { width: 32 },
  words: { flex: 1, minWidth: 0 },
  note: { flexShrink: 0, maxWidth: 170 },
});

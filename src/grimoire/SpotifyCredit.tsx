import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { color, size, type } from './theme.generated';

/** Spotify demande un lien vers son app ; à défaut, vers son site. */
const openSpotify = () =>
  Linking.openURL('spotify:').catch(() => Linking.openURL('https://open.spotify.com').catch(() => {}));

/** Icône officielle, jamais sous 21 dp ; blanche, car le fond n'est ni noir ni blanc. */
export function SpotifyCredit() {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Musique fournie par Spotify. Ouvrir Spotify" onPress={openSpotify} style={styles.row}>
      <Image source={require('../../assets/grimoire/spotify/spotify-icon-white.png')} contentFit="contain" style={styles.logo} />
      <Text numberOfLines={2} style={styles.text}>
        Musique fournie par Spotify
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { height: size.touch, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  logo: { width: 21, height: 21 },
  text: { ...type.credit, flexShrink: 1, color: color.textFaint },
});

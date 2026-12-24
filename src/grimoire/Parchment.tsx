import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

/** Texture de parchemin, à poser en premier dans un cadre à fond `parchment` ou `page`. */
export function Parchment({ opacity = 0.62 }: { opacity?: number }) {
  return (
    <Image
      source={require('../../assets/grimoire/textures/parchemin.jpg')}
      contentFit="cover"
      style={[styles.fill, { opacity }]}
    />
  );
}

const styles = StyleSheet.create({ fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } });

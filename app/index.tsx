import { Redirect } from 'expo-router';
import { Platform } from 'react-native';

/** On prépare sur PC, on joue sur le téléphone. */
export default function Index() {
  return <Redirect href={Platform.OS === 'web' ? '/prep/library' : '/play'} />;
}

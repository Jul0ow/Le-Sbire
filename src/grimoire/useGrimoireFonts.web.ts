import { useFonts } from 'expo-font';

export function useGrimoireFonts() {
  const [ready, error] = useFonts({
    'Almendra-Bold': require('../../assets/grimoire/polices/Almendra-Bold.ttf'),
    'FiraSans-Regular': require('../../assets/grimoire/polices/FiraSans-Regular.ttf'),
    'FiraSans-Medium': require('../../assets/grimoire/polices/FiraSans-Medium.ttf'),
    'FiraSansExtraCondensed-Medium': require('../../assets/grimoire/polices/FiraSansExtraCondensed-Medium.ttf'),
  });
  return ready || error !== null;
}

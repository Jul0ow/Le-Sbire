import { Stack } from 'expo-router';

import { color } from '@/grimoire/theme.generated';
import { useGrimoireFonts } from '@/grimoire/useGrimoireFonts';

export default function PlayLayout() {
  if (!useGrimoireFonts()) return null;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.leather } }} />;
}

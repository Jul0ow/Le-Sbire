import { Redirect, Slot, useSegments } from 'expo-router';
import { Platform } from 'react-native';

import { useAuthState } from '@/auth/useAuthState';
import { useGrimoireFonts } from '@/grimoire/useGrimoireFonts';
import { useReview } from '@/prep/review/useReview';
import { PrepShell } from '@/prep/ui/PrepShell';
import { pageOf } from '@/prep/ui/SideNav';

/** Le cadre Grimoire. Une page de détail allume sa liste dans le menu. */
function WebLayout() {
  const { count } = useReview();
  const segments = useSegments() as string[];
  const ready = useGrimoireFonts();
  if (!ready) return null;
  return (
    <PrepShell current={pageOf(segments[1])} reviewCount={count}>
      <Slot />
    </PrepShell>
  );
}

/** Sans connexion, la base rend des listes vides : on ne lit rien avant. */
function SignedInLayout() {
  return useAuthState().status === 'ready' ? <WebLayout /> : null;
}

/** On prépare sur PC ; l'app Android ne sert qu'à jouer. */
const PhoneLayout = () => <Redirect href="/play" />;

export default Platform.OS === 'web' ? SignedInLayout : PhoneLayout;

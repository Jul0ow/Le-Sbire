import { Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Slot, Tabs, useSegments } from 'expo-router';
import { useToReview } from '@/data/queries';
import { useGrimoireFonts } from '@/grimoire/useGrimoireFonts';
import { PrepShell } from '@/prep/ui/PrepShell';
import { pageOf } from '@/prep/ui/SideNav';
import { colors } from '@/ui/theme';

const PREP_ROUTES = [
  { name: 'library', title: 'Bibliothèque', icon: 'bookshelf', href: '/prep/library' },
  { name: 'explore', title: 'Explorer', icon: 'magnify', href: '/prep/explore' },
  { name: 'triage', title: 'Trier', icon: 'playlist-check', href: '/prep/triage' },
  { name: 'review', title: 'À revoir', icon: 'history', href: '/prep/review' },
  { name: 'boards', title: 'Tableaux', icon: 'view-grid', href: '/prep/boards' },
] as const;

/** Sur PC : le cadre Grimoire. Une page de détail allume sa liste dans le menu. */
function WebLayout() {
  const reviewCount = useToReview().data?.length;
  const segments = useSegments() as string[];
  const ready = useGrimoireFonts();
  if (!ready) return null;
  return (
    <PrepShell current={pageOf(segments[1])} reviewCount={reviewCount}>
      <Slot />
    </PrepShell>
  );
}

/** Dans l'app Android : anciens écrans, gardés jusqu'à ce que « Préparer » soit fini sur PC. */
function PhoneLayout() {
  const reviewCount = useToReview().data?.length ?? 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      {PREP_ROUTES.map((r) => (
        <Tabs.Screen
          key={r.name}
          name={r.name}
          options={{
            title: r.title,
            tabBarBadge: r.name === 'review' && reviewCount > 0 ? reviewCount : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name={r.icon} size={size} color={color as string} />
            ),
          }}
        />
      ))}
      <Tabs.Screen name="ambiance/[id]" options={{ href: null }} />
      <Tabs.Screen name="board/[id]" options={{ href: null }} />
    </Tabs>
  );
}

export default Platform.OS === 'web' ? WebLayout : PhoneLayout;

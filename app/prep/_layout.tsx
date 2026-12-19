import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Slot, Tabs, useRouter, useSegments } from 'expo-router';
import { useToReview } from '@/data/queries';
import { colors, spacing } from '@/ui/theme';

// Les écrans de préparation ; les tâches suivantes ajoutent leurs entrées ici.
export const PREP_ROUTES = [
  { name: 'library', title: 'Bibliothèque', icon: 'bookshelf', href: '/prep/library' },
  { name: 'explore', title: 'Explorer', icon: 'magnify', href: '/prep/explore' },
  { name: 'triage', title: 'Trier', icon: 'playlist-check', href: '/prep/triage' },
  { name: 'review', title: 'À revoir', icon: 'history', href: '/prep/review' },
  { name: 'boards', title: 'Tableaux', icon: 'view-grid', href: '/prep/boards' },
] as const;

const WIDE = 900;

function useReviewCount() {
  return useToReview().data?.length ?? 0;
}

function Sidebar() {
  const reviewCount = useReviewCount();
  const router = useRouter();
  const segments = useSegments() as string[];
  const current = segments[1];
  return (
    <View style={styles.sidebar}>
      {PREP_ROUTES.map((r) => (
        <Pressable
          key={r.name}
          accessibilityRole="button"
          accessibilityLabel={r.title}
          onPress={() => router.push(r.href as never)}
          style={[styles.item, current === r.name && styles.itemActive]}
        >
          <MaterialCommunityIcons name={r.icon} size={20} color={colors.text} />
          <Text style={styles.itemLabel}>{r.title}</Text>
          {r.name === 'review' && reviewCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{reviewCount}</Text>
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

export default function PrepLayout() {
  const reviewCount = useReviewCount();
  const { width } = useWindowDimensions();
  if (Platform.OS === 'web' && width >= WIDE) {
    return (
      <View style={styles.row}>
        <Sidebar />
        <View style={styles.flex}>
          <Slot />
        </View>
      </View>
    );
  }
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

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  flex: { flex: 1 },
  sidebar: {
    width: 220,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.sm,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
  },
  itemActive: { backgroundColor: colors.border },
  itemLabel: { color: colors.text, fontSize: 16, flex: 1 },
  badge: {
    backgroundColor: colors.danger,
    borderRadius: 10,
    minWidth: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  badgeText: { color: colors.text, fontSize: 12, fontWeight: '700' },
});

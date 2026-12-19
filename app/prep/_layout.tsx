import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Slot, Tabs, useRouter, useSegments } from 'expo-router';
import { colors, spacing } from '@/ui/theme';

// Les écrans de préparation ; les tâches suivantes ajoutent leurs entrées ici.
export const PREP_ROUTES = [
  { name: 'library', title: 'Bibliothèque', icon: 'bookshelf', href: '/prep/library' },
  { name: 'explore', title: 'Explorer', icon: 'magnify', href: '/prep/explore' },
  { name: 'triage', title: 'Trier', icon: 'playlist-check', href: '/prep/triage' },
] as const;

const WIDE = 900;

function Sidebar() {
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
        </Pressable>
      ))}
    </View>
  );
}

export default function PrepLayout() {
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
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name={r.icon} size={size} color={color as string} />
            ),
          }}
        />
      ))}
      <Tabs.Screen name="ambiance/[id]" options={{ href: null }} />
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
  itemLabel: { color: colors.text, fontSize: 16 },
});

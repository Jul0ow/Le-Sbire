import '../global.css';

import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthState } from '@/auth/useAuthState';
import { RepoProvider, useRepo } from '@/data/queries';
import { color } from '@/grimoire/theme.generated';
import { loopbackUrl } from '@/spotify/loopback';

// Avant tout affichage : la session et la connexion Spotify sont propres à chaque adresse.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const url = loopbackUrl(window.location.href);
  if (url) window.location.replace(url);
}

// Routes accessibles sans connexion (lab : écran de spike, dev seulement ; grimoire : démo sur données d'exemple).
const PUBLIC_ROUTES = ['login', 'callback', 'lab', 'grimoire'];

function Guarded() {
  const { status } = useAuthState();
  const segments = useSegments() as string[];
  const first = segments[0] ?? '';

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: color.leather, justifyContent: 'center' }}>
        <ActivityIndicator color={color.textMuted} />
      </View>
    );
  }

  const isPublic = PUBLIC_ROUTES.includes(first);
  let redirect: '/login' | '/' | null = null;
  if (status !== 'ready' && !isPublic) redirect = '/login';
  else if (status === 'ready' && first === 'login') redirect = '/';

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.leather },
        }}
      />
      {redirect ? <Redirect href={redirect} /> : null}
    </>
  );
}

function Providers({ children }: { children: React.ReactNode }) {
  const repo = useRepo();
  return <RepoProvider repo={repo}>{children}</RepoProvider>;
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  // Au retour dans l'app, le téléphone relit ce qui a été préparé sur PC. Le navigateur le fait seul.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Providers>
        <StatusBar style="light" />
        <Guarded />
      </Providers>
    </QueryClientProvider>
  );
}

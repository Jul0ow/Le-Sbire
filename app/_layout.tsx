import '../global.css';

import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthState } from '@/auth/useAuthState';
import { RepoProvider, useRepo } from '@/data/queries';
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
      <View style={{ flex: 1, backgroundColor: '#0F0F14', justifyContent: 'center' }}>
        <ActivityIndicator color="#F2F2F7" />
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
          contentStyle: { backgroundColor: '#0F0F14' },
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
  return (
    <QueryClientProvider client={queryClient}>
      <Providers>
        <StatusBar style="light" />
        <Guarded />
      </Providers>
    </QueryClientProvider>
  );
}

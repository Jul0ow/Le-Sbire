import { useEffect, useRef, useState } from 'react';
import { Platform, Text } from 'react-native';

import { finishWebLogin } from '@/spotify/auth';
import { Btn } from '@/prep/ui/Btn';
import { txt } from '@/prep/ui/kit';
import { SoberPage } from '@/ui/SoberPage';

/** Page de retour de Spotify. En natif, la connexion se termine dans `useSpotifyLogin`. */
export default function Callback() {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || started.current) return;
    started.current = true;
    finishWebLogin(window.location.search).then(
      (returnTo) => window.location.replace(returnTo),
      (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
    );
  }, []);

  return (
    <SoberPage title={error ? 'Connexion à Spotify impossible' : 'Connexion à Spotify…'}>
      {error ? (
        <>
          <Text role="alert" style={txt.muted}>
            {error}
          </Text>
          <Btn kind="primary" title="Revenir" onPress={() => window.location.replace('/login')} />
        </>
      ) : null}
    </SoberPage>
  );
}

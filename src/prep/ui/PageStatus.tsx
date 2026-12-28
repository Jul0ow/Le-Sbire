import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MigrationNeededError } from '@/data/repo';

import { Btn } from './Btn';
import { EmptyState } from './EmptyState';
import { txt } from './kit';

export type Loadable = { isError: boolean; error: unknown; data: unknown; refetch: () => unknown };

/** Pour les chargements courts : on n'affiche rien avant ce délai. */
const QUIET_MS = 400;

function Loading({ text }: { text: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShown(true), QUIET_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <View aria-live="polite" style={styles.box}>
      {shown ? <Text style={txt.muted}>{text}</Text> : null}
    </View>
  );
}

type Props = { queries: Loadable[]; loading?: string };

/** Page qui charge ou qui n'a pas pu charger. */
export function PageStatus({ queries, loading = 'Je sors tes ambiances du coffre…' }: Props) {
  const failed = queries.filter((q) => q.isError && q.data === undefined);
  if (!failed.length) return <Loading text={loading} />;
  const migration = failed.map((q) => q.error).find((e) => e instanceof MigrationNeededError);
  return (
    <EmptyState
      title={migration ? 'Base à mettre à jour' : 'Ta bibliothèque ne répond pas'}
      text={migration?.message ?? 'Vérifie ta connexion internet, puis réessaie. Rien n’est perdu.'}
    >
      <Btn title="Réessayer" onPress={() => failed.forEach((q) => void q.refetch())} />
    </EmptyState>
  );
}

/** Tout est là ? */
export const isReady = (queries: Loadable[]) => queries.every((q) => q.data !== undefined);

const styles = StyleSheet.create({ box: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 } });

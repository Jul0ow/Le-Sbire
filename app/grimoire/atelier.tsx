import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Btn } from '@/prep/ui/Btn';
import { Chip } from '@/prep/ui/Chip';
import { ConfirmDialog } from '@/prep/ui/ConfirmDialog';
import { EmptyState } from '@/prep/ui/EmptyState';
import { Field, SearchField } from '@/prep/ui/Field';
import { font, ink } from '@/prep/ui/kit';
import { MoreMenu } from '@/prep/ui/MoreMenu';
import { PageHeader } from '@/prep/ui/PageHeader';
import { PrepShell } from '@/prep/ui/PrepShell';
import { SidePanel } from '@/prep/ui/SidePanel';

const LIEUX = ['Tout', 'Forêt', 'Taverne', 'Château'];

/** Essai du socle de « Préparer », sur données d'exemple. À retirer quand les vraies pages l'utilisent. */
export default function Atelier() {
  const [q, setQ] = useState('');
  const [lieu, setLieu] = useState('Tout');
  const [name, setName] = useState('');
  const [panel, setPanel] = useState(true);
  const [asking, setAsking] = useState(false);
  const [last, setLast] = useState('Choisis une action dans le menu « ··· ».');

  return (
    <PrepShell current="boards" reviewCount={7}>
      <View style={styles.row}>
        <View style={styles.page}>
          <PageHeader title="Séance 12">
            <SearchField label="Rechercher une ambiance" value={q} onChange={setQ} style={styles.search} />
            <MoreMenu
              items={[
                { title: 'Renommer', onPress: () => setLast('Renommer') },
                { title: 'Dupliquer', onPress: () => setLast('Dupliquer') },
                { title: 'Supprimer', onPress: () => setAsking(true) },
              ]}
            />
            <Btn kind={panel ? 'plain' : 'primary'} title="Nouvelle ambiance" onPress={() => setPanel(true)} />
          </PageHeader>
          <View style={styles.chips}>
            {LIEUX.map((l) => (
              <Chip key={l} title={l} pressed={l === lieu} onPress={() => setLieu(l)} />
            ))}
          </View>
          <EmptyState title="Ta bibliothèque est vide" text={last}>
            <Btn title="Bouton indisponible" disabled onPress={() => {}} />
          </EmptyState>
        </View>
        {panel ? (
          <SidePanel
            title="Nouvelle ambiance"
            onClose={() => setPanel(false)}
            footer={<Btn kind="primary" title="Créer l’ambiance" disabled={!name.trim()} onPress={() => setPanel(false)} />}
          >
            <Field label="Lieu" placeholder="Forêt, auberge, port" value={name} onChangeText={setName} />
            <Text style={styles.note}>Une création s’ouvre toujours ici, jamais dans la page.</Text>
          </SidePanel>
        ) : null}
      </View>
      {asking ? (
        <ConfirmDialog
          title="Supprimer Forêt · calme"
          text="Ses 24 morceaux quittent cette ambiance, avec leurs notes. Ils restent dans tes autres ambiances et sur Spotify."
          items={['Séance 12 : la tuile disparaît, il en reste 5', 'Voyage et campement : la tuile disparaît, il en reste 4. Il en faudra une autre pour l’activer']}
          confirmLabel="Supprimer"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            setLast('Supprimé, pour l’exemple.');
          }}
        />
      ) : null}
    </PrepShell>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  search: { width: 240 },
  chips: { flexDirection: 'row', gap: 6, paddingVertical: 14, paddingHorizontal: 24 },
  note: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: ink.muted },
});

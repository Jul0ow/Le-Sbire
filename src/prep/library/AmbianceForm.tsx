import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePatchAmbiance, useSaveAmbiance } from '@/data/queries';
import { TwinError, type AmbiancePatch } from '@/data/repo';
import type { Ambiance } from '@/domain/types';
import { GRAVURES, motifOf, suggestMotif } from '@/grimoire/gravures';
import type { FieldId, MotifId } from '@/grimoire/types';

import { Btn } from '../ui/Btn';
import { Field } from '../ui/Field';
import { ink, RADIUS, txt } from '../ui/kit';
import { SidePanel } from '../ui/SidePanel';
import { findTwin, twinText } from './facts';

const FIELDS = Object.keys(GRAVURES) as FieldId[];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Props = {
  ambiances: Ambiance[];
  /** L'ambiance à renommer ; absente pour une création. */
  editing?: Ambiance;
  onClose: () => void;
  onDone: (id: string) => void;
};

/** Création et renommage : le même panneau. */
export function AmbianceForm({ ambiances, editing, onClose, onDone }: Props) {
  const create = useSaveAmbiance();
  const patch = usePatchAmbiance();
  const [place, setPlace] = useState(editing?.place ?? '');
  const [nuance, setNuance] = useState(editing?.nuance ?? '');
  const [picked, setPicked] = useState<MotifId | null>(editing ? motifOf(editing) : null);

  const current = editing ? motifOf(editing) : null;
  const motif = picked ?? suggestMotif(place) ?? current;
  const twin = findTwin(ambiances, place, nuance, editing?.id);
  const incomplete = !place.trim() || !nuance.trim() || !motif || (motif === 'autre' && !editing);
  const { isPending, error } = editing ? patch : create;

  const submit = () => {
    if (incomplete || twin || isPending) return;
    const next = { place: capital(place.trim()), nuance: nuance.trim(), motif };
    if (!editing) {
      create.mutate({ ...next, color: ink.selected, icon: 'music', volumeOffset: 0 }, { onSuccess: (a) => onDone(a.id) });
      return;
    }
    // Seulement ce qui change : le volume a pu bouger sur le téléphone.
    const changes: AmbiancePatch = { id: editing.id };
    if (next.place !== editing.place) changes.place = next.place;
    if (next.nuance !== editing.nuance) changes.nuance = next.nuance;
    if (motif !== current) changes.motif = motif;
    if (Object.keys(changes).length === 1) onDone(editing.id);
    else patch.mutate(changes, { onSuccess: () => onDone(editing.id) });
  };

  const alert = twin
    ? twinText(twin, !!editing)
    : error
      ? error instanceof TwinError
        ? error.message
        : 'Pas enregistré. Vérifie ta connexion, puis réessaie.'
      : null;

  return (
    <SidePanel
      title={editing ? 'Renommer l’ambiance' : 'Nouvelle ambiance'}
      onClose={onClose}
      footer={
        <Btn
          kind="primary"
          title={editing ? 'Enregistrer' : 'Créer l’ambiance'}
          disabled={incomplete || !!twin || isPending}
          onPress={submit}
        />
      }
    >
      <Field
        label="Lieu"
        placeholder="Forêt, auberge, port"
        value={place}
        autoFocus
        suggestions={[...new Set([...FIELDS.map((f) => GRAVURES[f].label), ...ambiances.map((a) => a.place)])]}
        onChangeText={(v) => {
          setPlace(v);
          setPicked(null);
        }}
        onSubmitEditing={submit}
      />
      <Field label="Nuance" placeholder="calme, tension, nuit" value={nuance} onChangeText={setNuance} onSubmitEditing={submit} />
      <View role="group" aria-label="Gravure" style={styles.pictures}>
        <View>
          <Text style={txt.note}>Gravure</Text>
          <Text style={txt.small}>Proposée d’après le lieu, modifiable</Text>
        </View>
        {[FIELDS.slice(0, 4), FIELDS.slice(4)].map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((f) => (
              <Pressable
                key={f}
                accessibilityRole="button"
                accessibilityLabel={`Gravure ${GRAVURES[f].label}`}
                aria-pressed={motif === f}
                accessibilityState={{ selected: motif === f }}
                onPress={() => setPicked(f)}
                style={[styles.pick, motif === f && styles.on]}
              >
                <Image source={GRAVURES[f].image} contentFit="cover" contentPosition={{ left: '50%', top: '30%' }} style={styles.image} />
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      {alert ? (
        <Text role="alert" style={[txt.muted, styles.alert]}>
          {alert}
        </Text>
      ) : null}
    </SidePanel>
  );
}

const styles = StyleSheet.create({
  pictures: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  pick: { flex: 1, height: 64, borderRadius: RADIUS, boxShadow: `0 0 0 1px ${ink.line}` },
  on: { boxShadow: `0 0 0 3px ${ink.selected}` },
  image: { flex: 1, borderRadius: RADIUS, filter: [{ brightness: 1.25 }] },
  alert: { color: ink.gold },
});

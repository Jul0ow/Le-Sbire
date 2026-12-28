import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { usePatchAmbiance, usePutEntry } from '@/data/queries';
import { MAX_OFFSET, MIN_OFFSET } from '@/domain/volume';
import type { Ambiance, Rating, TrackEntry } from '@/domain/types';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { fieldTint, Lettrine } from '@/grimoire/Lettrine';
import { SpotifyCredit } from '@/grimoire/SpotifyCredit';
import { signed, splitName } from '@/grimoire/text';

import { clock, fullName, spotifyUrl } from '../shared/names';
import { Btn } from '../ui/Btn';
import { Chip } from '../ui/Chip';
import { CrossIcon } from '../ui/Icons';
import { css, font, ink, isHovered, RADIUS, txt, usePanelWidth } from '../ui/kit';
import { MoreMenu } from '../ui/MoreMenu';
import { Range } from '../ui/Range';
import { RoundBtn } from '../ui/RoundBtn';
import { Tip } from '../ui/Tip';
import { UndoBar } from '../ui/UndoBar';

const RATINGS: { value: Rating; text: string; label: string }[] = [
  { value: null, text: '—', label: 'Aucune note' },
  { value: 'ok', text: 'ok', label: 'Ok' },
  { value: 'perfect', text: 'parfait', label: 'Parfait' },
];

function RatingButtons({ entry, onPick }: { entry: TrackEntry; onPick: (r: Rating) => void }) {
  return (
    <View role="group" aria-label={`Note de ${entry.name}`} style={styles.seg}>
      {RATINGS.map(({ value, text, label }) => {
        const on = entry.rating === value;
        return (
          <Pressable
            key={text}
            accessibilityRole="button"
            accessibilityLabel={label}
            aria-pressed={on}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(value)}
            style={[styles.mark, on && styles.markOn]}
          >
            {(s) => (
              <Text style={[txt.small, isHovered(s) && styles.markHover, on && styles.markOnText]}>{text}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

type Props = {
  ambiance: Ambiance;
  /** Ses morceaux, gardés et écartés. */
  entries: TrackEntry[];
  onRename: () => void;
  onMerge: () => void;
  onDelete: () => void;
  onClose: () => void;
};

/** Détail d'une ambiance. À monter avec sa clé : le dernier geste et l'onglet repartent de zéro. */
export function AmbianceDetail({ ambiance, entries, onRename, onMerge, onDelete, onClose }: Props) {
  const width = usePanelWidth();
  const put = usePutEntry();
  const patch = usePatchAmbiance();
  const gilded = useSharedValue(0);
  const [tab, setTab] = useState<TrackEntry['status']>('kept');
  const [moved, setMoved] = useState<TrackEntry | null>(null);
  /** Volume montré pendant le réglage, puis jusqu'à son enregistrement. */
  const [dial, setDial] = useState<number | null>(null);
  const volume = dial ?? ambiance.volumeOffset;
  /** Réglage pas encore envoyé. */
  const tuning = useRef<number | null>(null);
  const movers = useRef<(HostInstance | null)[]>([]);
  /** Ligne qui reçoit le focus quand celle qu'on vient de déplacer a disparu. */
  const nextFocus = useRef<number | null>(null);

  const motif = motifOf(ambiance);
  const { image } = pictureOf(motif);
  const [letter, rest] = splitName(ambiance.place);
  const kept = entries.filter((e) => e.status === 'kept');
  const out = entries.filter((e) => e.status === 'discarded');
  const shown = tab === 'kept' ? kept : out;

  useEffect(() => {
    if (nextFocus.current === null) return;
    const list = movers.current.slice(0, shown.length);
    list[Math.min(nextFocus.current, list.length - 1)]?.focus();
    nextFocus.current = null;
  });

  const setVolume = (value: number) => {
    tuning.current = value;
    setDial(value);
  };
  const saveVolume = () => {
    const volumeOffset = tuning.current;
    if (volumeOffset === null) return;
    tuning.current = null;
    // Le curseur garde la main jusqu'à la relecture : celle d'un réglage précédent ne le ramène pas en arrière.
    const release = () => setDial((d) => (d === volumeOffset && tuning.current === null ? null : d));
    patch.mutateAsync({ id: ambiance.id, volumeOffset }).then(release, release);
  };

  const move = (entry: TrackEntry, index: number) => {
    nextFocus.current = index;
    setMoved(entry);
    put.mutate({ ...entry, status: entry.status === 'kept' ? 'discarded' : 'kept' });
  };

  return (
    <View role="complementary" aria-label={`Détail de ${fullName(ambiance)}`} style={[styles.panel, { width }]}>
      <View style={[styles.head, { backgroundColor: fieldTint(motif) }]}>
        {image ? <Image source={image} contentFit="cover" contentPosition={{ left: '50%', top: '30%' }} style={styles.fill} /> : null}
        <View style={[styles.fill, styles.veil]} />
        <View style={styles.titleRow}>
          <Lettrine letter={letter} motif={motif} gilded={gilded} />
          <View style={styles.titleWords}>
            <Text role="heading" aria-level={2} aria-label={fullName(ambiance)} numberOfLines={1} style={styles.title}>
              {rest}
            </Text>
            <Text aria-hidden numberOfLines={1} style={txt.note}>
              {ambiance.nuance}
            </Text>
          </View>
        </View>
        <View style={styles.tools}>
          <MoreMenu
            style={styles.onImage}
            items={[
              { title: 'Renommer', onPress: onRename },
              { title: 'Fusionner', onPress: onMerge },
              { title: 'Supprimer', onPress: onDelete },
            ]}
          />
          <Btn icon title="×" label="Fermer le détail" onPress={onClose} style={styles.onImage} />
        </View>
      </View>

      <View style={styles.volume}>
        <View style={styles.volumeRow}>
          <Text style={txt.note}>Volume relatif</Text>
          <Text style={[txt.strong, styles.number]}>{signed(volume)}</Text>
        </View>
        <Range
          label="Volume relatif"
          min={MIN_OFFSET}
          max={MAX_OFFSET}
          step={5}
          value={volume}
          onChange={setVolume}
          onDone={saveVolume}
        />
      </View>

      <View role="group" aria-label="Morceaux" style={styles.tabs}>
        <Chip title={`Gardés · ${kept.length}`} pressed={tab === 'kept'} onPress={() => setTab('kept')} />
        <Chip title={`Écartés · ${out.length}`} pressed={tab === 'discarded'} onPress={() => setTab('discarded')} />
      </View>

      <ScrollView style={styles.list}>
        {shown.map((e, i) => (
          <View key={e.trackUri} style={styles.track}>
            <View style={styles.words}>
              <Tip tip={e.name} href={spotifyUrl(e.trackUri)} style={txt.body} />
              <Tip tip={`${e.artist} · ${clock(e.durationMs)}`} style={txt.small} />
            </View>
            {tab === 'kept' ? (
              <>
                <RatingButtons entry={e} onPick={(rating) => rating !== e.rating && put.mutate({ ...e, rating })} />
                <RoundBtn
                  size={28}
                  label={`Écarter ${e.name}`}
                  ref={(node) => {
                    movers.current[i] = node;
                  }}
                  onPress={() => move(e, i)}
                >
                  <CrossIcon />
                </RoundBtn>
              </>
            ) : (
              <Chip
                title="Reprendre"
                label={`Reprendre ${e.name}`}
                ref={(node) => {
                  movers.current[i] = node;
                }}
                onPress={() => move(e, i)}
              />
            )}
          </View>
        ))}
        {shown.length ? null : (
          <Text style={[txt.muted, styles.none]}>
            {tab === 'kept' ? (
              <>
                Aucun morceau ici. Range-en depuis{' '}
                <Link href="/prep/triage" style={styles.link}>
                  Trier
                </Link>
                .
              </>
            ) : (
              'Aucun morceau écarté.'
            )}
          </Text>
        )}
      </ScrollView>

      <View style={(moved || put.isError || patch.isError) && styles.moved}>
        {put.isError || patch.isError ? (
          <Text role="alert" style={txt.note}>
            Pas enregistré. Vérifie ta connexion, puis recommence.
          </Text>
        ) : (
          <UndoBar
            text={moved && `${moved.name}${moved.status === 'kept' ? ' : écarté' : ' : repris, avec sa note'}`}
            onPress={() => {
              if (moved) put.mutate(moved);
              setMoved(null);
            }}
          />
        )}
      </View>
      <View style={styles.credit}>
        <SpotifyCredit />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexShrink: 0, backgroundColor: ink.panel, borderLeftWidth: 1, borderLeftColor: ink.line },
  head: { height: 170, flexShrink: 0 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  veil: css({ backgroundImage: 'linear-gradient(180deg, rgba(22,14,8,0) 25%, rgba(22,14,8,0.96) 80%)' }),
  titleRow: { position: 'absolute', left: 16, right: 16, bottom: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  titleWords: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.title, fontSize: 28, lineHeight: 30, color: ink.text },
  tools: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', gap: 6 },
  onImage: { backgroundColor: 'rgba(26,15,7,0.88)' },
  volume: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: ink.line },
  volumeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  number: { fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', gap: 6, paddingVertical: 10, paddingHorizontal: 16 },
  list: { flex: 1, paddingHorizontal: 16 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, borderBottomWidth: 1, borderBottomColor: ink.line },
  words: { flex: 1, minWidth: 0 },
  seg: { flexDirection: 'row', flexShrink: 0, borderWidth: 1, borderColor: ink.line, borderRadius: RADIUS },
  mark: { minWidth: 28, height: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 3 },
  markOn: { backgroundColor: ink.hover },
  markHover: { color: ink.text },
  markOnText: { fontFamily: font.strong, color: ink.selected },
  none: { marginVertical: 14 },
  link: { color: ink.gold },
  moved: { paddingVertical: 5, paddingHorizontal: 16, backgroundColor: ink.hover },
  credit: { alignItems: 'flex-start', paddingHorizontal: 16 },
});

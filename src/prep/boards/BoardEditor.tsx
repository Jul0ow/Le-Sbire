import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAllEntries, useAllTiles, useAmbiances, useBoards, useComposeBoard, useCreateBoard } from '@/data/queries';
import { MAX_TILES, MIN_TILES } from '@/data/repo';
import { keptCounts } from '@/domain/entries';
import { songs } from '@/grimoire/text';
import { Title } from '@/grimoire/Title';

import { fullName, groupByPlace, matches } from '../shared/names';
import { Thumb } from '../shared/Thumb';
import { AddBtn } from '../ui/AddBtn';
import { Btn } from '../ui/Btn';
import { startDrag } from '../ui/drag';
import { EmptyState } from '../ui/EmptyState';
import { Field, SearchField } from '../ui/Field';
import { font, ink, RADIUS, txt, web } from '../ui/kit';
import { MoreMenu } from '../ui/MoreMenu';
import { isReady, PageStatus } from '../ui/PageStatus';
import { DeleteBoard } from './DeleteBoard';
import {
  contains,
  fromServer,
  hintFor,
  insertTile,
  isFull,
  MAX_LABEL,
  moveTile,
  removeTile,
  sameDraft,
  toSave,
  useDrafts,
  type Draft,
  type DraftTile,
} from './draft';
import { canInsert, indexOfZone, PhonePreview } from './PhonePreview';

/** À monter avec sa clé : la sélection et le renommage sont propres à un tableau. */
export function BoardEditor({ boardId }: { boardId: string }) {
  const router = useRouter();
  const boardsQ = useBoards();
  const tilesQ = useAllTiles();
  const ambiancesQ = useAmbiances();
  const entriesQ = useAllEntries();
  const compose = useComposeBoard();
  const duplicate = useCreateBoard();
  const stored = useDrafts((s) => s.drafts[boardId]);
  const setDraft = useDrafts((s) => s.set);
  const [selected, setSelected] = useState<number | null>(0);
  const [q, setQ] = useState('');
  const [over, setOver] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const queries = [boardsQ, tilesQ, ambiancesQ, entriesQ];
  const board = boardsQ.data?.find((b) => b.id === boardId);
  const saved = board && tilesQ.data ? fromServer(board, tilesQ.data) : null;
  const dirty = !!stored && !!saved && !sameDraft(stored, saved);

  // Fermer l'onglet perdrait le brouillon : le navigateur demande.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!isReady(queries)) return <PageStatus queries={queries} />;
  if (!board || !saved) {
    return (
      <EmptyState title="Ce tableau n’existe plus" text="Il a peut-être été supprimé depuis un autre onglet.">
        <Btn title="Voir les tableaux" onPress={() => router.replace('/prep/boards')} />
      </EmptyState>
    );
  }

  const ambiances = ambiancesQ.data ?? [];
  // Une ambiance supprimée entre-temps quitte aussi le brouillon.
  const draft: Draft = stored
    ? { ...stored, tiles: stored.tiles.filter((t) => ambiances.some((a) => a.id === t.ambianceId)) }
    : saved;
  const { tiles, name } = draft;
  const counts = keptCounts(entriesQ.data ?? []);
  const groups = groupByPlace(ambiances.filter((a) => matches(a, q)));

  const change = (patch: Partial<Draft>) => {
    compose.reset();
    duplicate.reset();
    setDraft(boardId, { ...draft, ...patch });
  };
  const setTiles = (next: DraftTile[], at: number | null) => {
    if (next === tiles) return;
    change({ tiles: next });
    setSelected(at);
  };
  const insert = (ambianceId: string, at: number) => setTiles(insertTile(tiles, ambianceId, at), at);
  const move = (from: number, to: number) => setTiles(moveTile(tiles, from, to), to);
  const remove = (i: number) => setTiles(removeTile(tiles, i), tiles.length > 1 ? Math.min(i, tiles.length - 2) : null);

  const missing = tiles.length < MIN_TILES;
  const busy = compose.isPending;
  const save = (activate: boolean) => {
    const sent = draft;
    compose.mutateAsync({ id: boardId, name, tiles: toSave(tiles), activate }).then(
      () => {
        // Ce qui a bougé pendant l'envoi reste à enregistrer.
        const now = useDrafts.getState().drafts[boardId];
        if (now && sameDraft(now, sent)) setDraft(boardId, null);
      },
      () => {},
    );
  };
  const keepName = () => {
    const clean = naming?.trim();
    if (clean && clean !== name) change({ name: clean });
    setNaming(null);
  };

  const status = compose.isError
    ? 'Pas enregistré. Vérifie ta connexion, puis réessaie.'
    : busy
      ? 'J’enregistre…'
      : duplicate.isSuccess
        ? 'Copie ajoutée à tes tableaux'
        : dirty
          ? board.isActive
            ? 'Non enregistré : le téléphone garde la version d’avant'
            : 'Non enregistré'
          : board.isActive
            ? 'Actif pour la séance'
            : 'Enregistré';

  const tile = selected === null ? undefined : tiles[selected];
  const current = tile && ambiances.find((a) => a.id === tile.ambianceId);

  return (
    <View style={styles.split}>
      <View role="complementary" aria-label="Ambiances disponibles" style={styles.source}>
        <View style={styles.sourceHead}>
          <SearchField label="Rechercher une ambiance" value={q} onChange={setQ} />
          <Text style={txt.small}>Glisse vers le tableau, ou utilise +</Text>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.sourceList}>
          {groups.length ? null : (
            <Text style={[txt.muted, styles.none]}>
              {ambiances.length ? (
                'Aucune ambiance à ce nom.'
              ) : (
                <>
                  Tu n’as pas encore d’ambiance. Crée-les dans la{' '}
                  <Link href="/prep/library" style={styles.back}>
                    Bibliothèque
                  </Link>
                  .
                </>
              )}
            </Text>
          )}
          {groups.map((g) => (
            <View key={g.place}>
              <Text role="heading" aria-level={2} style={[txt.name, styles.place]}>
                {g.place}
              </Text>
              {g.items.map((a) => {
                const on = contains(tiles, a.id);
                return (
                  <View
                    key={a.id}
                    {...web({
                      dataSet: on ? undefined : { drag: '' },
                      onMouseDown: (e: Parameters<typeof startDrag>[0]) =>
                        startDrag(e, {
                          label: fullName(a),
                          accept: canInsert(tiles, a.id),
                          onOver: setOver,
                          onDrop: (zone) => insert(a.id, indexOfZone(zone, tiles.length)),
                        }),
                    })}
                    style={styles.row}
                  >
                    <Thumb ambiance={a} dim={on} />
                    <View style={styles.words}>
                      <Text numberOfLines={1} style={txt.name}>
                        {a.nuance || 'sans nuance'}
                      </Text>
                      <Text style={txt.small}>{counts[a.id] ? songs(counts[a.id]) : 'vide'}</Text>
                    </View>
                    {on ? (
                      <Text style={[txt.small, styles.mark]}>au tableau</Text>
                    ) : (
                      <AddBtn
                        label={`Ajouter ${fullName(a)} au tableau`}
                        disabled={isFull(tiles)}
                        onPress={() => insert(a.id, tiles.length)}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.page}>
        <View style={styles.header}>
          <View style={styles.titleBox}>
            {naming === null ? (
              <Title size={26} level={1} style={styles.title}>
                {name}
              </Title>
            ) : (
              <TextInput
                accessibilityLabel="Nom du tableau"
                value={naming}
                autoFocus
                selectTextOnFocus
                onChangeText={setNaming}
                onBlur={keepName}
                onKeyPress={(e) => {
                  if (e.nativeEvent.key === 'Enter') keepName();
                  if (e.nativeEvent.key === 'Escape') setNaming(null);
                }}
                style={styles.nameInput}
              />
            )}
            <Text style={txt.note}>
              <Link href="/prep/boards" style={styles.back}>
                ← Tableaux
              </Link>
              {' · '}
              <Text aria-live="polite">{status}</Text>
            </Text>
          </View>
          <MoreMenu
            items={[
              { title: 'Renommer', onPress: () => setNaming(name) },
              { title: 'Dupliquer', onPress: () => duplicate.mutate({ name: `${name} (copie)`, tiles: toSave(tiles) }) },
              { title: 'Supprimer', onPress: () => setDeleting(true) },
            ]}
          />
          <Btn
            kind={board.isActive ? 'primary' : 'plain'}
            title="Enregistrer"
            disabled={busy || !dirty || (board.isActive && missing)}
            onPress={() => save(false)}
          />
          {board.isActive ? null : (
            <Btn kind="primary" title="Activer pour la séance" disabled={busy || missing} onPress={() => save(true)} />
          )}
        </View>

        <View style={styles.work}>
          <PhonePreview
            title={name}
            {...{ tiles, ambiances, counts, selected, over }}
            onOver={setOver}
            onSelect={setSelected}
            onMove={move}
            onRemove={remove}
          />
          <View role="region" aria-label="Tuile sélectionnée" style={styles.side}>
            <View>
              <Text style={styles.counter}>{`${tiles.length} sur ${MAX_TILES}`}</Text>
              <Text aria-live="polite" style={txt.note}>
                {hintFor(tiles.length, board.isActive)}
              </Text>
            </View>
            <View style={styles.line} />
            {tile && current && selected !== null ? (
              <>
                <View>
                  <Text style={styles.place2}>{current.place}</Text>
                  <Text style={txt.note}>{`${current.nuance} · Tuile ${selected + 1} sur ${tiles.length}`}</Text>
                </View>
                <Field
                  label="Libellé sur la tuile (facultatif)"
                  placeholder={current.place}
                  value={tile.label}
                  maxLength={MAX_LABEL}
                  onChangeText={(label) => change({ tiles: tiles.map((t) => (t === tile ? { ...t, label } : t)) })}
                />
                <View style={styles.pair}>
                  <Btn title="← Avancer" style={styles.half} disabled={selected === 0} onPress={() => move(selected, selected - 1)} />
                  <Btn
                    title="Reculer →"
                    style={styles.half}
                    disabled={selected === tiles.length - 1}
                    onPress={() => move(selected, selected + 1)}
                  />
                </View>
                <Btn title="Retirer du tableau" onPress={() => remove(selected)} />
                <Text style={txt.small}>Tuile au focus : flèches pour la déplacer, Suppr pour la retirer.</Text>
              </>
            ) : (
              <Text style={txt.muted}>Ajoute une ambiance, puis choisis une tuile pour la régler.</Text>
            )}
          </View>
        </View>
      </View>
      {deleting ? (
        <DeleteBoard board={board} onDone={() => router.replace('/prep/boards')} onCancel={() => setDeleting(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  source: { width: 264, flexShrink: 0, borderRightWidth: 1, borderRightColor: ink.line },
  sourceHead: { gap: 8, paddingTop: 20, paddingHorizontal: 16, paddingBottom: 12 },
  scroll: { flex: 1 },
  sourceList: { paddingHorizontal: 8, paddingBottom: 16 },
  none: { marginVertical: 12, marginHorizontal: 8 },
  place: { marginTop: 14, marginHorizontal: 8, marginBottom: 4, color: ink.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 5, paddingHorizontal: 8, borderRadius: RADIUS },
  words: { flex: 1, minWidth: 0 },
  mark: { color: ink.selected },
  page: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 83, paddingVertical: 14, paddingHorizontal: 24, borderBottomWidth: 1, borderBottomColor: ink.line },
  titleBox: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.title, fontSize: 26, lineHeight: 32, color: ink.text },
  nameInput: { height: 32, maxWidth: 420, paddingHorizontal: 10, borderWidth: 1, borderColor: ink.line, borderRadius: RADIUS, fontFamily: font.body, fontSize: 16, color: ink.text, backgroundColor: ink.page },
  back: { color: ink.gold },
  work: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 20, paddingVertical: 20, paddingHorizontal: 16 },
  side: { width: 220, flexShrink: 0, gap: 14 },
  counter: { fontFamily: font.strong, fontSize: 30, lineHeight: 36, color: ink.text, fontVariant: ['tabular-nums'] },
  line: { height: 1, backgroundColor: ink.line },
  place2: { fontFamily: font.title, fontSize: 22, lineHeight: 26, color: ink.text },
  pair: { flexDirection: 'row', gap: 8 },
  half: { flex: 1, paddingHorizontal: 0 },
});

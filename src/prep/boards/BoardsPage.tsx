import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAllTiles, useAmbiances, useBoards, useCreateBoard, useSaveBoard, useSetActiveBoard } from '@/data/queries';
import { MIN_TILES } from '@/data/repo';
import type { Board } from '@/domain/types';

import { Btn } from '../ui/Btn';
import { EmptyState } from '../ui/EmptyState';
import { Field } from '../ui/Field';
import { css, ink, txt } from '../ui/kit';
import { PageHeader } from '../ui/PageHeader';
import { isReady, PageStatus } from '../ui/PageStatus';
import { Row } from '../ui/Row';
import { SidePanel } from '../ui/SidePanel';
import { BoardCard } from './BoardCard';
import { DeleteBoard } from './DeleteBoard';
import { fromServer, toSave, useDrafts } from './draft';

const NOT_SAVED = 'Pas enregistré. Vérifie ta connexion, puis réessaie.';

/** Le plus récent d'abord, le tableau actif en tête. */
export function sortBoards(boards: Board[]): Board[] {
  const last = (b: Board) => [b.createdAt, b.updatedAt, b.playedAt].map((d) => (d ? Date.parse(d) : 0)).reduce((a, x) => Math.max(a, x), 0);
  return [...boards].sort((a, b) => Number(b.isActive) - Number(a.isActive) || last(b) - last(a));
}

export function BoardsPage() {
  const router = useRouter();
  const boardsQ = useBoards();
  const tilesQ = useAllTiles();
  const ambiancesQ = useAmbiances();
  const create = useCreateBoard();
  const rename = useSaveBoard();
  const activate = useSetActiveBoard();
  const renameDraft = useDrafts((s) => s.rename);
  const [panel, setPanel] = useState<{ renaming: Board | null } | null>(null);
  const [name, setName] = useState('');
  const [baseId, setBaseId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);

  const queries = [boardsQ, tilesQ, ambiancesQ];
  if (!isReady(queries)) {
    return (
      <View style={styles.page}>
        <PageHeader title="Tableaux" />
        <PageStatus queries={queries} />
      </View>
    );
  }
  const boards = sortBoards(boardsQ.data ?? []);
  const tilesOf = (id: string) => (tilesQ.data ?? []).filter((t) => t.boardId === id).sort((a, b) => a.position - b.position);
  const copy = (b: Board) => toSave(fromServer(b, tilesOf(b.id)).tiles);

  const open = (renaming: Board | null) => {
    create.reset();
    rename.reset();
    setName(renaming?.name ?? '');
    setBaseId(null);
    setPanel({ renaming });
  };
  const busy = create.isPending || rename.isPending;
  const submit = () => {
    const clean = name.trim();
    if (!clean || !panel || busy) return;
    if (panel.renaming) {
      const { id } = panel.renaming;
      // Par la promesse : on a pu quitter la page entre-temps.
      rename.mutateAsync({ id, name: clean }).then(
        () => {
          renameDraft(id, clean);
          setPanel(null);
        },
        () => {},
      );
      return;
    }
    const base = boards.find((b) => b.id === baseId);
    create.mutate(
      { name: clean, tiles: base ? copy(base) : [] },
      { onSuccess: (b) => router.push(`/prep/board/${b.id}` as Href) },
    );
  };

  const newButton = <Btn kind={panel ? 'plain' : 'primary'} title="Nouveau tableau" onPress={() => open(null)} />;
  const failed = activate.isError || (!panel && create.isError);

  return (
    <View style={styles.split}>
      <View style={styles.page}>
        <PageHeader title="Tableaux">{boards.length ? newButton : null}</PageHeader>
        {failed ? (
          <Text role="alert" style={[txt.note, styles.alert]}>
            {NOT_SAVED}
          </Text>
        ) : null}
        {boards.length ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            <View style={styles.grid}>
              {boards.map((b) => (
                <BoardCard
                  key={b.id}
                  board={b}
                  tiles={tilesOf(b.id)}
                  ambiances={ambiancesQ.data ?? []}
                  menu={[
                    ...(!b.isActive && tilesOf(b.id).length >= MIN_TILES
                      ? [{ title: 'Activer pour la séance', onPress: () => activate.mutate(b.id) }]
                      : []),
                    { title: 'Renommer', onPress: () => open(b) },
                    { title: 'Dupliquer', onPress: () => create.mutate({ name: `${b.name} (copie)`, tiles: copy(b) }) },
                    { title: 'Supprimer', onPress: () => setDeleting(b) },
                  ]}
                />
              ))}
            </View>
          </ScrollView>
        ) : (
          <EmptyState
            title="Aucun tableau pour l’instant"
            text="Un tableau réunit les 5 à 8 ambiances que tu auras sous la main pendant la séance."
          >
            {newButton}
          </EmptyState>
        )}
      </View>
      {panel ? (
        <SidePanel
          title={panel.renaming ? 'Renommer le tableau' : 'Nouveau tableau'}
          onClose={() => setPanel(null)}
          footer={
            <>
              {create.isError || rename.isError ? (
                <Text role="alert" style={[txt.note, styles.warn]}>
                  {NOT_SAVED}
                </Text>
              ) : null}
              <Btn
                kind="primary"
                title={panel.renaming ? 'Enregistrer' : 'Créer le tableau'}
                disabled={!name.trim() || busy}
                onPress={submit}
              />
            </>
          }
        >
          <Field
            key={panel.renaming?.id ?? 'new'}
            label="Nom"
            placeholder="Séance 14 : le pont des brumes"
            value={name}
            autoFocus
            selectTextOnFocus
            onChangeText={setName}
            onSubmitEditing={submit}
          />
          {panel.renaming ? null : (
            <View role="group" aria-label="Partir de" style={styles.bases}>
              <Text style={txt.note}>Partir de</Text>
              <ScrollView style={styles.baseList}>
                <Row selected={baseId === null} onPress={() => setBaseId(null)}>
                  <Text style={[txt.body, styles.baseName]}>Un tableau vide</Text>
                </Row>
                {boards.map((b) => (
                  <Row key={b.id} selected={baseId === b.id} onPress={() => setBaseId(b.id)}>
                    <Text style={[txt.body, styles.baseName]}>{b.name}</Text>
                    <Text style={txt.small}>{`${tilesOf(b.id).length} ambiances`}</Text>
                  </Row>
                ))}
              </ScrollView>
            </View>
          )}
        </SidePanel>
      ) : null}
      {deleting ? <DeleteBoard board={deleting} onDone={() => setDeleting(null)} onCancel={() => setDeleting(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  scroll: { flex: 1 },
  content: { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 24 },
  grid: css({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 14 }),
  alert: { paddingVertical: 8, paddingHorizontal: 24, color: ink.gold, backgroundColor: ink.panel },
  warn: { color: ink.gold },
  bases: { flex: 1, minHeight: 0, gap: 6 },
  baseList: { flex: 1, marginHorizontal: -8 },
  baseName: { flex: 1, minWidth: 0 },
});

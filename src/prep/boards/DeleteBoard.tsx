import { useDeleteBoard } from '@/data/queries';
import type { Board } from '@/domain/types';

import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useDrafts } from './draft';

export function DeleteBoard({ board, onDone, onCancel }: { board: Board; onDone: () => void; onCancel: () => void }) {
  const remove = useDeleteBoard();
  const setDraft = useDrafts((s) => s.set);
  return (
    <ConfirmDialog
      title="Supprimer ce tableau"
      text={
        remove.isError
          ? 'La suppression n’est pas passée, rien n’a changé. Réessaie.'
          : `${board.name} sera supprimé. Tes ambiances et leurs morceaux ne changent pas.`
      }
      items={board.isActive ? ['Il est actif pour la séance : l’écran de jeu n’aura plus de tableau'] : []}
      confirmLabel="Supprimer"
      busy={remove.isPending}
      onConfirm={() => {
        // Par la promesse : l'éditeur disparaît avec son tableau, et ses rappels avec lui.
        remove.mutateAsync(board.id).then(
          () => {
            setDraft(board.id, null);
            onDone();
          },
          () => {},
        );
      }}
      onCancel={onCancel}
    />
  );
}

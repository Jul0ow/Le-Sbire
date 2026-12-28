import { useLocalSearchParams } from 'expo-router';

import { BoardEditor } from '@/prep/boards/BoardEditor';

export default function BoardRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BoardEditor key={id} boardId={id} />;
}

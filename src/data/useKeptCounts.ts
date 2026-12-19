import { useQueries } from '@tanstack/react-query';
import type { Ambiance } from '../domain/types';
import { keys, useRepo } from './queries';

// Nombre de morceaux gardés par ambiance (mêmes clés de cache que useEntries).
export function useKeptCounts(ambiances: Ambiance[]): Record<string, number> {
  const repo = useRepo();
  const results = useQueries({
    queries: ambiances.map((a) => ({
      queryKey: keys.entries(a.id),
      queryFn: () => repo.listEntries(a.id),
    })),
  });
  const counts: Record<string, number> = {};
  ambiances.forEach((a, i) => {
    counts[a.id] = results[i]?.data?.filter((e) => e.status === 'kept').length ?? 0;
  });
  return counts;
}

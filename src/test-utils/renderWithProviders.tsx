import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { createMemoryRepo } from '@/data/memoryRepo';
import { RepoProvider } from '@/data/queries';
import type { LibraryRepo } from '@/data/repo';

const clients = new Set<QueryClient>();

// gcTime: Infinity => aucun minuteur de GC react-query, donc Jest sort proprement.
afterEach(() => {
  clients.forEach((c) => c.clear());
  clients.clear();
});

export async function renderWithProviders(
  ui: ReactElement,
  { repo = createMemoryRepo() }: { repo?: LibraryRepo } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.add(queryClient);
  const result = await render(
    <QueryClientProvider client={queryClient}>
      <RepoProvider repo={repo}>{ui}</RepoProvider>
    </QueryClientProvider>,
  );
  return { ...result, repo, queryClient };
}

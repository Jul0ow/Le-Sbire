const mockRedirect = jest.fn();
let mockSegments: string[] = [];
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return {
    Redirect: ({ href }: { href: string }) => {
      mockRedirect(href);
      return null;
    },
    Stack: () => <Text>stack</Text>,
    Link: ({ children }: { children: React.ReactNode }) => children,
    useSegments: () => mockSegments,
    useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

const mockGetSession = jest.fn();
jest.mock('@/data/supabase', () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => mockGetSession(...a),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: jest.fn() } } }),
      signInWithPassword: jest.fn(),
    },
  },
}));
const mockTokensGet = jest.fn();
jest.mock('@/spotify/tokenStore', () => ({
  tokenStore: { get: (...a: unknown[]) => mockTokensGet(...a) },
}));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';

import { createMemoryRepo } from '@/data/memoryRepo';
import { RepoProvider } from '@/data/queries';
import RootLayout from '../../app/_layout';
import Index from '../../app/index';

const session = { data: { session: { user: { id: 'u' } } } };
const tokens = { accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 3600_000 };

beforeEach(() => {
  mockRedirect.mockReset();
  mockSegments = [];
  mockGetSession.mockReset();
  mockTokensGet.mockReset();
});

describe('garde d’accès', () => {
  it('redirects to login without supabase session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockTokensGet.mockResolvedValue(tokens);
    await render(<RootLayout />);
    await waitFor(() => expect(mockRedirect).toHaveBeenCalledWith('/login'));
  });

  it('redirects to login without spotify tokens', async () => {
    mockGetSession.mockResolvedValue(session);
    mockTokensGet.mockResolvedValue(null);
    await render(<RootLayout />);
    await waitFor(() => expect(mockRedirect).toHaveBeenCalledWith('/login'));
  });

  it('shows home when both present', async () => {
    mockGetSession.mockResolvedValue(session);
    mockTokensGet.mockResolvedValue(tokens);
    await render(<RootLayout />);
    await waitFor(() => expect(screen.getByText('stack')).toBeTruthy());
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('laisse passer callback sans connexion', async () => {
    mockSegments = ['callback'];
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockTokensGet.mockResolvedValue(null);
    await render(<RootLayout />);
    await waitFor(() => expect(screen.getByText('stack')).toBeTruthy());
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});

describe('accueil', () => {
  async function renderIndex(withBoard: boolean) {
    const repo = createMemoryRepo();
    if (withBoard) {
      const a = await repo.saveAmbiance({ place: 'Ville', nuance: 'Taverne', color: '#fff', icon: 'x', volumeOffset: 0 });
      const b = await repo.saveBoard({ name: 'Séance 1' });
      await repo.saveTiles(
        b.id,
        Array.from({ length: 5 }, (_, i) => ({ position: i, ambianceId: a.id, label: null })),
      );
      await repo.setActiveBoard(b.id);
    }
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={qc}>
        <RepoProvider repo={repo}>
          <Index />
        </RepoProvider>
      </QueryClientProvider>,
    );
  }

  it('Jouer disabled without active board', async () => {
    await renderIndex(false);
    await waitFor(() => expect(screen.getByText('Aucun tableau actif — prépare une séance')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Jouer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Préparer' })).toBeEnabled();
  });

  it('Jouer enabled with active board', async () => {
    await renderIndex(true);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Jouer' })).toBeEnabled());
    expect(screen.queryByText('Aucun tableau actif — prépare une séance')).toBeNull();
  });
});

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

import { render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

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
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
  });

  it.each([
    ['android', '/play'],
    ['web', '/prep/library'],
  ] as const)('%s ouvre %s', async (platform, href) => {
    Platform.OS = platform;
    await render(<Index />);
    expect(mockRedirect).toHaveBeenCalledWith(href);
  });
});

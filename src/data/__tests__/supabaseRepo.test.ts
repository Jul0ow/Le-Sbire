/**
 * Suite de contrat sur un vrai Supabase local.
 *   npx supabase start
 *   RUN_SUPABASE_TESTS=1 SUPABASE_TEST_URL=... SUPABASE_TEST_KEY=... npx jest -c jest.supabase.config.js
 * (URL / clé publique affichées par `npx supabase status`.) Un utilisateur de
 * test est créé via l'API d'auth locale, et ses données sont purgées avant chaque test.
 */
import { createClient } from '@supabase/supabase-js';
import { createSupabaseRepo } from '../supabaseRepo';
import { repoContract } from './repoContract';

const run = process.env.RUN_SUPABASE_TESTS === '1';
const url = process.env.SUPABASE_TEST_URL ?? 'http://127.0.0.1:54321';
const key = process.env.SUPABASE_TEST_KEY ?? '';
const email = 'test-repo@lesbire.test';
const password = 'test-password-123';

if (run) {
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  beforeAll(async () => {
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      const up = await client.auth.signUp({ email, password });
      if (up.error) throw up.error;
      const again = await client.auth.signInWithPassword({ email, password });
      if (again.error) throw again.error;
    }
  }, 30000);
  repoContract('supabase', async () => {
    // cascade : ambiances -> entries/tiles ; boards -> tiles
    await client.from('boards').delete().not('id', 'is', null);
    await client.from('ambiances').delete().not('id', 'is', null);
    await client.from('triage_queue').delete().not('track_uri', 'is', null);
    await client.from('recommendations').delete().not('spotify_id', 'is', null);
    return createSupabaseRepo(client);
  });
} else {
  describe.skip('LibraryRepo contract: supabase (RUN_SUPABASE_TESTS=1 requis)', () => {
    it('skipped', () => {});
  });
}

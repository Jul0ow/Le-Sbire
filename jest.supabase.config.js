// Suite de contrat sur un vrai Supabase local : environnement node pur, car le
// preset jest-expo remplace fetch par un mock React Native.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/supabaseRepo.test.ts'],
  transform: {
    '\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }],
  },
};

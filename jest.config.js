module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '/dist/', 'repoContract'],
  resolver: 'react-native-reanimated/jest/resolver',
  setupFilesAfterEnv: ['./jest-setup.js'],
};

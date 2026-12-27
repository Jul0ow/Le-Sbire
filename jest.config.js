module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '/dist/', 'repoContract'],
  resolver: 'react-native-reanimated/jest/resolver',
  moduleNameMapper: { '\\.css$': '<rootDir>/src/test-utils/cssStub.js' },
  setupFilesAfterEnv: ['./jest-setup.js'],
};

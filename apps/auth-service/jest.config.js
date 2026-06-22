module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }] },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@fintech/shared-kernel$': '<rootDir>/../../packages/shared-kernel/src/index.ts',
  },
  moduleDirectories: ['node_modules', '<rootDir>/../../node_modules'],
};

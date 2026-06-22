module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }] },
  testEnvironment: 'node',
  testTimeout: 120_000,
  maxWorkers: 1,
  moduleNameMapper: {
    '^@fintech/shared-kernel$': '<rootDir>/../../packages/shared-kernel/src/index.ts',
  },
  moduleDirectories: ['node_modules', '<rootDir>/../../node_modules'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/worker.main.ts',
    '!src/worker.module.ts',
    '!src/worker.module.ts',
    '!src/saga/saga-consumer.worker.ts',
    '!src/outbox/outbox-publisher.worker.ts',
    '!src/messaging/rabbitmq.service.ts',
    '!src/**/*.module.ts',
    '!src/database/entities/**',
  ],
  coverageThreshold: {
    global: {
      branches: 54,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};

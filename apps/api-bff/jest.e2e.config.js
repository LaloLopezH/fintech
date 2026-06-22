const baseConfig = require('./jest.config');

module.exports = {
  ...baseConfig,
  testPathIgnorePatterns: ['/node_modules/'],
  testRegex: '.*\\.e2e-spec\\.ts$',
};

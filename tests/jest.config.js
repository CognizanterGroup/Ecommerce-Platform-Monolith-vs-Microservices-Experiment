module.exports = {
  testEnvironment: 'node',
  testTimeout: 20000,
  globalSetup: './setup.js',
  testMatch: ['**/*.test.js'],
  testPathIgnorePatterns: ['/node_modules/', '/microservices/', '/monolith/'],
  verbose: true,
};

const baseConfig = require('./jest.config.js')

module.exports = async () => {
  const config = await baseConfig();
  return {
    ...config,
    setupFilesAfterEnv: ['<rootDir>/jest.setup.integration.js'],
    testMatch: [
    '<rootDir>/tests/integration/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/__tests__/integration/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/__tests__/api/billing-e2e.test.ts'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
  ],
  testTimeout: 30000,
  moduleNameMapper: {
    ...config.moduleNameMapper,
    // Remove the db mock for integration tests
    '^@/lib/db$': '<rootDir>/src/lib/db.ts'
  }
  }
}
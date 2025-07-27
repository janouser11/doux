const baseConfig = require('./jest.config.js')

module.exports = async () => {
  const config = await baseConfig();
  return {
    ...config,
    testMatch: [
    '<rootDir>/tests/integration/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/__tests__/integration/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/__tests__/api/billing-e2e.test.ts'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
  ],
  testTimeout: 30000,
  }
}
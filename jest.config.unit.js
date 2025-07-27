const baseConfig = require('./jest.config.js')

module.exports = async () => {
  const config = await baseConfig();
  return {
    ...config,
    testMatch: [
    '<rootDir>/tests/unit/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/tests/unit/**/*.spec.{ts,tsx,js,jsx}',
    '<rootDir>/src/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/**/*.spec.{ts,tsx,js,jsx}'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    '<rootDir>/tests/integration/',
    '<rootDir>/src/__tests__/integration/',
    '<rootDir>/src/__tests__/api/billing-e2e.test.ts'
  ],
  }
}
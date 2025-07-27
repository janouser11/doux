const baseConfig = require('./jest.config.js')

module.exports = {
  ...baseConfig,
  testMatch: [
    '<rootDir>/src/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/src/**/*.spec.{ts,tsx,js,jsx}'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    '<rootDir>/src/__tests__/integration/',
    '<rootDir>/src/__tests__/api/billing-e2e.test.ts'
  ],
}
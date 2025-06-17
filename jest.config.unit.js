const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

// Optimized config for unit tests only (fast feedback loop)
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testMatch: [
    '<rootDir>/src/__tests__/components/**/*.test.{ts,tsx}',
    '<rootDir>/src/__tests__/api/feedback.test.ts',
    '<rootDir>/src/__tests__/lib/**/*.test.{ts,tsx}',
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    '<rootDir>/node_modules/',
    '<rootDir>/src/__tests__/integration/',
    '<rootDir>/src/__tests__/api/task*.test.ts',  // Skip slow API tests
    '<rootDir>/src/__tests__/api/summary.test.ts',
    '<rootDir>/src/__tests__/api/quick-update.test.ts',
    '<rootDir>/src/__tests__/claude.test.ts',  // Skip Claude integration
    '<rootDir>/src/__tests__/api.chat.test.ts',  // Skip chat integration
  ],
  collectCoverageFrom: [
    'src/components/**/*.{js,jsx,ts,tsx}',
    'src/lib/utils.ts',
    'src/hooks/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/test/**/*',
  ],
  coverageThreshold: {
    global: {
      branches: 5,
      functions: 5,
      lines: 5,
      statements: 5,
    },
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '^next/server$': '<rootDir>/src/test/mocks/next-server-mock.js'
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-markdown|remark-parse|remark-rehype|unified|bail|is-plain-obj|trough|vfile|unist-util-stringify-position|mdast-util-from-markdown|mdast-util-to-string|micromark|mdast-util-to-hast|hast-util-to-jsx-runtime|property-information|hast-util-whitespace|space-separated-tokens|comma-separated-tokens|estree-util-is-identifier-name|hast-util-to-jsx-runtime)/)',
  ],
  // Optimize for speed
  maxWorkers: '50%',
  testTimeout: 10000,  // 10 seconds max per test
  cache: true,
  cacheDirectory: '<rootDir>/.jest-cache',
}

module.exports = createJestConfig(customJestConfig)
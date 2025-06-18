const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

// Integration test configuration for comprehensive bug fix verification
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.integration.js'],
  testEnvironment: 'jsdom',
  testMatch: [
    '<rootDir>/src/__tests__/integration/empty-state.test.ts',
    '<rootDir>/src/__tests__/integration/task-lifecycle.test.ts', 
    '<rootDir>/src/__tests__/integration/first-task-selection.test.ts',
    '<rootDir>/src/__tests__/integration/api-efficiency.test.ts',
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    '<rootDir>/node_modules/',
    '<rootDir>/src/__tests__/components/', // Focus on integration only
  ],
  collectCoverageFrom: [
    'src/lib/claude.ts',
    'src/lib/db.ts', 
    'src/lib/constants.ts',
    'src/app/api/chat/route.ts',
    '!src/**/*.d.ts',
    '!src/test/**/*',
  ],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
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
  // Integration tests may need more time for API calls
  testTimeout: 30000,  // 30 seconds max per test
  maxWorkers: 1, // Sequential execution for API call counting accuracy
  cache: true,
  cacheDirectory: '<rootDir>/.jest-cache',
}

module.exports = createJestConfig(customJestConfig)
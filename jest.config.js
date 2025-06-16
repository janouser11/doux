const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
})

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testMatch: [
    '**/__tests__/**/*.test.{ts,tsx,js,jsx}',
    '**/?(*.)+(spec|test).{ts,tsx,js,jsx}'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    'task-quick-update.test.ts',
    'tasks.test.ts',
    'task-id.test.ts', 
    'summary.test.ts',
    'api.chat.test.ts',
    'claude.test.ts',
    'feedback-integration.test.tsx',
    'quick-update.test.ts',
    'chat-bulk-operations.test.ts',
    'integration.test.ts',
    'FeedbackModal.test.tsx'
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/test/**/*',
  ],
  coverageThreshold: {
    global: {
      branches: 10,
      functions: 10,
      lines: 10,
      statements: 10,
    },
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '^jose': '<rootDir>/src/test/mocks/jose-mock.js',
    '^openid-client': '<rootDir>/src/test/mocks/openid-client-mock.js',
    '^next/server$': '<rootDir>/src/test/mocks/next-server-mock.js'
  },
  transformIgnorePatterns: [
    'node_modules/(?!(jose|openid-client|oidc-token-hash|@panva|next-auth)/)'
  ],
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig)
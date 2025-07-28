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
    '<rootDir>/tests/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/tests/**/*.spec.{ts,tsx,js,jsx}'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!tests/**/*',
  ],
  coverageThreshold: {
    global: {
      branches: 15,
      functions: 15,
      lines: 15,
      statements: 15,
    },
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '^jose': '<rootDir>/tests/fixtures/mocks/jose-mock.js',
    '^openid-client': '<rootDir>/tests/fixtures/mocks/openid-client-mock.js',
    '^next/server$': '<rootDir>/tests/fixtures/mocks/next-server-mock.js',
    '^next-auth$': '<rootDir>/tests/fixtures/mocks/next-auth-mock.js',
    '^next-auth/providers/google$': '<rootDir>/tests/fixtures/mocks/next-auth-providers-mock.js',
    '^next-auth/providers/credentials$': '<rootDir>/tests/fixtures/mocks/next-auth-providers-mock.js',
    '^@anthropic-ai/sdk$': '<rootDir>/tests/fixtures/mocks/anthropic-mock.js',
    '^isows$': '<rootDir>/tests/fixtures/mocks/isows-mock.js',
    '^@/lib/db$': '<rootDir>/tests/fixtures/mocks/db-mock.js'
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@anthropic-ai|jose|openid-client|oidc-token-hash|@panva|next-auth|@next|uuid|isows)/)'
  ],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  globals: {
    'ts-jest': {
      useESM: true,
      tsconfig: 'tsconfig.test.json'
    }
  }
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig)
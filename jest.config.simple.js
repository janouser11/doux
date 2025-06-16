const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

// Minimal Jest config that just works
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testMatch: [
    '<rootDir>/src/__tests__/components/AuthForm.test.tsx',
    '<rootDir>/src/__tests__/components/ChatInput.test.tsx',
    '<rootDir>/src/__tests__/components/AppLayout.test.tsx',
    '<rootDir>/src/__tests__/components/TaskCard.test.tsx',
    '<rootDir>/src/__tests__/components/accessibility.test.tsx',
    '<rootDir>/src/__tests__/components/FeedbackModal.test.tsx',
    '<rootDir>/src/__tests__/api/feedback.test.ts'
  ],
  testPathIgnorePatterns: [
    '<rootDir>/e2e/',
    '<rootDir>/node_modules/'
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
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
  }
}

module.exports = createJestConfig(customJestConfig)
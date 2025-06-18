/**
 * Jest setup specifically for integration tests
 * This ensures proper mocking before any modules are loaded
 */

// Set test environment variables first
process.env.NODE_ENV = 'test'
process.env.TEST_MODE = 'true'
process.env.MAX_TEST_API_CALLS = '10'

// Mock Anthropic SDK completely before any imports
jest.mock('@anthropic-ai/sdk', () => {
  const mockCreate = jest.fn().mockResolvedValue({
    content: [
      { type: 'text', text: "Mock Claude response for integration tests" }
    ],
    stop_reason: 'end_turn',
    usage: { input_tokens: 10, output_tokens: 20 }
  })

  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: mockCreate
      }
    }))
  }
})

// Mock the API safety tracker
jest.mock('@/test/utils/api-safety', () => ({
  recordTestAPICall: jest.fn(),
  APICallTracker: jest.fn().mockImplementation(() => ({
    recordCall: jest.fn(),
    getCallCount: jest.fn().mockReturnValue(1),
    reset: jest.fn()
  }))
}))

// Mock credits system to avoid real credit checks
jest.mock('@/lib/credits', () => ({
  checkAndDeductCredit: jest.fn().mockResolvedValue(true),
  getUserCredits: jest.fn().mockResolvedValue({ credits: 100 }),
  deductCredits: jest.fn().mockResolvedValue(true)
}))

// Disable logging to reduce test noise
const originalLog = console.log
console.log = (...args) => {
  // Only log test results, not internal library logs
  if (args[0] && (args[0].includes('PASS') || args[0].includes('FAIL') || args[0].includes('Test Suites'))) {
    originalLog(...args)
  }
}

// Set up base Jest configuration
require('./jest.setup.js')
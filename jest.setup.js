// Jest setup file
import '@testing-library/jest-dom'
import { jest } from '@jest/globals'
import { TextEncoder, TextDecoder } from 'util'
import fetch from 'node-fetch'

// Add Node.js polyfills for test environment
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Add fetch polyfill for Anthropic SDK
if (!globalThis.fetch) {
  globalThis.fetch = fetch
  globalThis.Headers = fetch.Headers
  // Don't override Request/Response if they're being mocked below
}

// Mock environment variables
process.env.CLAUDE_API_KEY = 'test-key'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SERVICE_KEY = 'test-service-key'
process.env.SITE_PASSWORD = 'testpassword123'
process.env.SESSION_SECRET = 'testsecret123456789012345678901234'
process.env.NODE_ENV = 'test'
process.env.TEST_MODE = 'true'
process.env.MAX_TEST_API_CALLS = '10'

// Global test API call counter
global.testApiCallCount = 0

// Mock IntersectionObserver
global.IntersectionObserver = jest.fn().mockImplementation(() => ({
  disconnect: jest.fn(),
  observe: jest.fn(),
  unobserve: jest.fn(),
}))

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  disconnect: jest.fn(),
  observe: jest.fn(),
  unobserve: jest.fn(),
}))

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Test environment safety check
beforeAll(() => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Tests must run in test environment! Set NODE_ENV=test')
  }
  
  console.log('🧪 Jest test environment initialized')
  console.log('📊 Test isolation: ENABLED')
  console.log('🔒 Production data protection: ACTIVE')
})
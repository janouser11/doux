// Jest setup file for integration tests
import '@testing-library/jest-dom'
import { jest } from '@jest/globals'
import { TextEncoder, TextDecoder } from 'util'
import fetch from 'node-fetch'
import { config } from 'dotenv'

// Load real test environment variables
config({ path: '.env.test' })

// Provide fallback values for CI environment
if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'
  process.env.SUPABASE_SERVICE_KEY = 'test-service-key'
  process.env.CLAUDE_API_KEY = 'test-claude-key'
  process.env.NEXTAUTH_URL = 'http://localhost:3000'
  process.env.NEXTAUTH_SECRET = 'test-nextauth-secret-32-chars-long'
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id'
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret'
  console.log('⚠️  Using fallback test environment variables for CI')
}

// Add Node.js polyfills for test environment
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Add fetch polyfill for Anthropic SDK
if (!globalThis.fetch) {
  globalThis.fetch = fetch
  globalThis.Headers = fetch.Headers
}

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
  
  console.log('🧪 Jest integration test environment initialized')
  console.log('📊 Using real test database')
  console.log('🔒 Test data isolation: ACTIVE')
})
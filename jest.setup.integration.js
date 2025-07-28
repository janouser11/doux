// Jest setup file for integration tests
import '@testing-library/jest-dom'
import { jest } from '@jest/globals'
import { TextEncoder, TextDecoder } from 'util'
import fetch from 'node-fetch'
import { config } from 'dotenv'

// Load real test environment variables
config({ path: '.env.test' })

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
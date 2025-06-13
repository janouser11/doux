/**
 * Test Environment Configuration
 * Sets up isolated testing environment with proper data separation
 */

import { setupTestTables, cleanupTestTables, clearTestData } from './test-database'

export class TestEnvironment {
  private static isSetup = false

  /**
   * Initialize the test environment
   * Call this once before running tests
   */
  static async setup() {
    if (this.isSetup) return

    // Ensure we're in test mode
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Test environment can only be set up in test mode')
    }

    console.log('🧪 Setting up test environment...')
    
    try {
      await setupTestTables()
      this.isSetup = true
      console.log('✅ Test environment ready')
    } catch (error) {
      console.error('❌ Failed to setup test environment:', error)
      throw error
    }
  }

  /**
   * Clean up the test environment
   * Call this after all tests are complete
   */
  static async teardown() {
    if (!this.isSetup) return

    console.log('🧹 Tearing down test environment...')
    
    try {
      await cleanupTestTables()
      this.isSetup = false
      console.log('✅ Test environment cleaned up')
    } catch (error) {
      console.error('❌ Failed to cleanup test environment:', error)
      throw error
    }
  }

  /**
   * Reset test data between test suites
   * Keeps tables but clears all data
   */
  static async reset() {
    if (!this.isSetup) {
      await this.setup()
    }

    try {
      await clearTestData()
      console.log('🔄 Test data reset')
    } catch (error) {
      console.error('❌ Failed to reset test data:', error)
      throw error
    }
  }

  /**
   * Check if we're in a safe test environment
   */
  static isSafeTestEnvironment() {
    const requiredEnvVars = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'SUPABASE_SERVICE_KEY'
    ]

    const hasRequiredVars = requiredEnvVars.every(envVar => process.env[envVar])
    const isTestMode = process.env.NODE_ENV === 'test'
    const hasTestPrefix = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('test') || 
                         process.env.DATABASE_URL?.includes('test')

    return {
      isValid: hasRequiredVars && isTestMode,
      hasRequiredVars,
      isTestMode,
      hasTestPrefix,
      warnings: [
        !hasRequiredVars && 'Missing required environment variables',
        !isTestMode && 'Not in test mode (NODE_ENV !== "test")',
        !hasTestPrefix && 'Consider using a test-specific database URL'
      ].filter(Boolean)
    }
  }
}
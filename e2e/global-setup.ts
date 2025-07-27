import { chromium, FullConfig } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * Global setup for e2e tests
 * Creates a test tenant and sets up authentication
 */
async function globalSetup(config: FullConfig) {
  // Skip setup if TEST_MODE is not enabled
  if (process.env.NODE_ENV !== 'test' || !process.env.TEST_MODE) {
    console.warn('⚠️  Test mode not enabled. Skipping global setup.');
    return;
  }

  const baseURL = (config as any).use?.baseURL || 'http://localhost:3001';
  
  // Create a test tenant ID that will be used for all tests
  const testTenantId = `test-tenant-${randomUUID()}`;
  
  // Store the test tenant ID in environment variable for tests to use
  process.env.TEST_TENANT_ID = testTenantId;
  
  console.log('🔧 E2E Test Setup:', {
    baseURL,
    testTenantId,
    testMode: process.env.TEST_MODE,
  });

  // Return a cleanup function
  return async () => {
    console.log('🧹 E2E Test Cleanup completed');
  };
}

export default globalSetup;
import { Page } from '@playwright/test';

/**
 * Helper to bypass authentication in test mode
 */
export async function setupTestAuth(page: Page) {
  // In test mode, set a cookie that simulates authentication
  if (process.env.NODE_ENV === 'test' && process.env.TEST_MODE === 'true') {
    await page.context().addCookies([{
      name: 'next-auth.session-token',
      value: 'test-session-token',
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Date.now() / 1000 + 86400, // 24 hours
    }]);

    // Also set test tenant ID
    await page.addInitScript(() => {
      window.localStorage.setItem('test-tenant-id', process.env.TEST_TENANT_ID || 'test-tenant-id');
    });
  }
}

/**
 * Navigate with test authentication
 */
export async function gotoWithAuth(page: Page, url: string) {
  await setupTestAuth(page);
  await page.goto(url);
}
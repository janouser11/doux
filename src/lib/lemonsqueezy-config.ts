/**
 * Lemon Squeezy API configuration
 * Handles test/production mode based on environment
 *
 * IMPORTANT: Lemon Squeezy uses the SAME API URL for both test and production.
 * The API key determines which mode you're in:
 * - Test API keys (usually start with 'test_') work with test data
 * - Live API keys work with production data
 */

export function getLemonSqueezyConfig() {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY!;

  // Determine if we're in test mode based on:
  // 1. Environment (dev/staging = test mode)
  // 2. Explicit test mode flag
  // Note: We can't reliably detect test vs live from the API key itself
  // Lemon Squeezy test API keys don't have a consistent format
  const isTestMode =
    process.env.NODE_ENV !== 'production' || process.env.LEMONSQUEEZY_TEST_MODE === 'true';

  // Log environment details for debugging
  if (process.env.NODE_ENV === 'development' || process.env.ENABLE_DEBUG_LOGS === 'true') {
    console.log('=== LEMON SQUEEZY CONFIG ===');
    console.log('Environment:', process.env.NODE_ENV);
    console.log('Test Mode:', isTestMode);
    console.log('API Key Set:', !!apiKey);
    console.log('API Key Preview:', apiKey ? `${apiKey.substring(0, 10)}...` : 'not set');
    console.log('Store ID:', process.env.LEMONSQUEEZY_STORE_ID);
    console.log('Product ID:', process.env.LEMONSQUEEZY_PRODUCT_ID);
    console.log('Variant ID:', process.env.LEMONSQUEEZY_VARIANT_ID);
    console.log('===========================');
  }

  // Lemon Squeezy uses the same API URL for both test and production
  // The API key determines which mode you're in
  const apiUrl = 'https://api.lemonsqueezy.com/v1';

  return {
    apiUrl,
    apiKey,
    storeId: process.env.LEMONSQUEEZY_STORE_ID!,
    productId: process.env.LEMONSQUEEZY_PRODUCT_ID!,
    variantId: process.env.LEMONSQUEEZY_VARIANT_ID!,
    webhookSecret: process.env.LEMONSQUEEZY_WEBHOOK_SECRET!,
    isTestMode,
  };
}

export function isLemonSqueezyTestSubscription(subscriptionId: string): boolean {
  // Test subscriptions have 'test' in their ID
  return subscriptionId.includes('test');
}

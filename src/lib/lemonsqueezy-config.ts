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

  // Lemon Squeezy uses the same API URL for both test and production
  // The API key determines which mode you're in
  const apiUrl = 'https://api.lemonsqueezy.com/v1';

  // Determine if we're in test mode based on:
  // 1. Environment (dev/staging = test mode)
  // 2. Explicit test mode flag
  // Note: We can't reliably detect test vs live from the API key itself
  // Lemon Squeezy test API keys don't have a consistent format
  const isTestMode =
    process.env.NODE_ENV !== 'production' || process.env.LEMONSQUEEZY_TEST_MODE === 'true';

  // Always log environment details for debugging deployment issues
  console.log('=== LEMON SQUEEZY CONFIG ===');
  console.log('Environment:', process.env.NODE_ENV);
  console.log('Test Mode:', isTestMode);
  console.log('API Key Set:', !!apiKey);
  console.log(
    'API Key Preview:',
    apiKey ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 4)}` : 'not set'
  );
  console.log('API Key Length:', apiKey?.length || 0);
  console.log('Store ID:', process.env.LEMONSQUEEZY_STORE_ID || 'NOT SET');
  console.log('Product ID:', process.env.LEMONSQUEEZY_PRODUCT_ID || 'NOT SET');
  console.log('Variant ID:', process.env.LEMONSQUEEZY_VARIANT_ID || 'NOT SET');
  console.log('Webhook Secret Set:', !!process.env.LEMONSQUEEZY_WEBHOOK_SECRET);
  console.log('API URL:', apiUrl);
  console.log('Test Mode Flag:', process.env.LEMONSQUEEZY_TEST_MODE);
  console.log(
    'All LS ENV vars:',
    Object.keys(process.env)
      .filter((k) => k.includes('LEMONSQUEEZY'))
      .join(', ')
  );
  console.log('===========================');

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

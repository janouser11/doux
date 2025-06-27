#!/usr/bin/env node

/**
 * Manual test script for payment APIs
 * Run with: npx tsx scripts/test-payment-apis.ts
 */

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`${colors.green}✓${colors.reset} ${name}`);
  } catch (error) {
    console.log(`${colors.red}✗${colors.reset} ${name}`);
    console.error(`  ${colors.red}${error}${colors.reset}`);
  }
}

async function main() {
  console.log(`${colors.blue}Testing Payment APIs at ${BASE_URL}${colors.reset}\n`);

  // Test 1: Check credits endpoint
  await test('GET /api/user/credits should return credit status', async () => {
    const res = await fetch(`${BASE_URL}/api/user/credits`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    
    if (!('credits_used' in data)) throw new Error('Missing credits_used');
    if (!('daily_limit' in data)) throw new Error('Missing daily_limit');
    if (!('can_use_ai' in data)) throw new Error('Missing can_use_ai');
    
    console.log(`  Credits: ${data.credits_used}/${data.daily_limit}`);
  });

  // Test 2: Check subscription status
  await test('GET /api/subscription/status should return subscription info', async () => {
    const res = await fetch(`${BASE_URL}/api/subscription/status`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    
    if (!('subscription' in data)) throw new Error('Missing subscription data');
    console.log(`  Tier: ${data.subscription.tier}`);
  });

  // Test 3: Test checkout creation (without actually creating)
  await test('POST /api/subscription/checkout should validate inputs', async () => {
    const res = await fetch(`${BASE_URL}/api/subscription/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    
    // Should return 400 for missing returnUrl
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  });

  // Test 4: Test webhook signature validation
  await test('POST /api/webhooks/lemonsqueezy should reject invalid signature', async () => {
    const res = await fetch(`${BASE_URL}/api/webhooks/lemonsqueezy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-signature': 'invalid',
      },
      body: JSON.stringify({ test: true }),
    });
    
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  console.log(`\n${colors.green}Payment API tests completed!${colors.reset}`);
}

// Run tests
main().catch(console.error);
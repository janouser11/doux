#!/usr/bin/env node
/**
 * Test script for /api/verify-payment endpoint
 * 
 * Usage:
 *   node scripts/test-verify-payment-api.js
 * 
 * This script tests the payment verification endpoint that handles
 * Lemon Squeezy order verification redirects.
 * 
 * Test flow:
 * 1. User (authenticated) completes payment in Lemon Squeezy
 * 2. LS redirects to /api/verify-payment?order_id=xxx
 * 3. Endpoint verifies order and upgrades authenticated user
 * 4. User is redirected to /billing with success/error
 * 
 * NOTE: This endpoint now requires authentication.
 * The email used for payment can be different from the app email.
 */

const fetch = require('node-fetch');
require('dotenv').config({ path: '.env.local' });

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Test configuration
const TEST_CASES = [
  {
    name: 'Valid order verification (requires real test order)',
    params: {
      order_id: 'test_order_123', // Replace with actual test order ID
    },
    expectedRedirect: '/billing?success=true',
    requiresAuth: true
  },
  {
    name: 'Missing order_id',
    params: {},
    expectedRedirect: '/billing?error=verification_failed',
    requiresAuth: true
  },
  {
    name: 'Invalid order ID format (SQL injection attempt)',
    params: {
      order_id: "test'; DROP TABLE users; --",
    },
    expectedRedirect: '/billing?error=verification_failed',
    requiresAuth: true
  },
  {
    name: 'No authentication (should fail)',
    params: {
      order_id: 'test_order_123',
    },
    expectedRedirect: '/billing?error=authentication_required',
    requiresAuth: false
  }
];

async function runTest(testCase) {
  console.log(`\n🧪 Testing: ${testCase.name}`);
  
  const params = new URLSearchParams(testCase.params);
  const url = `${BASE_URL}/api/verify-payment?${params}`;
  
  console.log(`   URL: ${url}`);
  console.log(`   Requires Auth: ${testCase.requiresAuth}`);
  
  try {
    const headers = {
      'X-Forwarded-For': '127.0.0.1' // Simulate IP for rate limiting
    };
    
    // If test requires auth, add cookie (you'll need to obtain this from a logged-in session)
    if (testCase.requiresAuth) {
      headers['Cookie'] = 'next-auth.session-token=YOUR_SESSION_TOKEN_HERE';
      console.log('   Note: You need to add a valid session token for authenticated tests');
    }
    
    const response = await fetch(url, {
      redirect: 'manual', // Don't follow redirects automatically
      headers
    });
    
    if (response.status === 307 || response.status === 308) {
      const location = response.headers.get('location');
      console.log(`   ✅ Redirected to: ${location}`);
      
      if (location && location.includes(testCase.expectedRedirect)) {
        console.log(`   ✅ PASSED: Redirect matches expected`);
      } else {
        console.log(`   ❌ FAILED: Expected redirect to contain "${testCase.expectedRedirect}"`);
      }
    } else {
      console.log(`   ❌ FAILED: Expected redirect, got status ${response.status}`);
      const body = await response.text();
      console.log(`   Response: ${body.substring(0, 200)}...`);
    }
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
}

async function testRateLimit() {
  console.log('\n🧪 Testing: Rate limiting (6 requests in quick succession)');
  console.log('   Note: Requires authentication - add session token');
  
  const params = new URLSearchParams({
    order_id: 'test_order_123'
  });
  
  for (let i = 1; i <= 6; i++) {
    const url = `${BASE_URL}/api/verify-payment?${params}`;
    
    try {
      const response = await fetch(url, {
        redirect: 'manual',
        headers: {
          'X-Forwarded-For': '192.168.1.100', // Same IP for all requests
          'Cookie': 'next-auth.session-token=YOUR_SESSION_TOKEN_HERE'
        }
      });
      
      const location = response.headers.get('location') || 'no redirect';
      
      if (i <= 5) {
        console.log(`   Request ${i}: ${response.status} - ${location}`);
      } else {
        if (location.includes('rate_limit_exceeded')) {
          console.log(`   Request ${i}: ✅ Rate limit enforced - ${location}`);
        } else {
          console.log(`   Request ${i}: ❌ Rate limit NOT enforced - ${location}`);
        }
      }
    } catch (error) {
      console.log(`   Request ${i}: ERROR - ${error.message}`);
    }
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

async function createTestOrder() {
  console.log('\n📝 Creating a test order in Lemon Squeezy...');
  console.log('\nTo create a test order:');
  console.log('1. Log in to your app first (to get authenticated)');
  console.log('2. Go to your Lemon Squeezy dashboard');
  console.log('3. Enable test mode (toggle in top-right)');
  console.log('4. Create a checkout link for your product');
  console.log('5. Complete purchase with test card: 4242 4242 4242 4242');
  console.log('   - You can use ANY email for payment (doesn\'t need to match app email)');
  console.log('6. Copy the order ID from the confirmation page');
  console.log('7. Update test_order_123 in this script with the actual order ID');
  console.log('\nTest mode indicators:');
  console.log('- Order IDs contain "test"');
  console.log('- Subscription IDs contain "test"');
  console.log('- No real charges are made');
  console.log('\nAuthentication Note:');
  console.log('- The endpoint now requires authentication');
  console.log('- The order will be applied to the LOGGED-IN user');
  console.log('- Payment email can be different from app email');
}

async function runAllTests() {
  console.log('🚀 Starting /api/verify-payment endpoint tests...');
  console.log(`   Base URL: ${BASE_URL}`);
  console.log(`   LEMON_SQUEEZY_API_KEY: ${process.env.LEMON_SQUEEZY_API_KEY ? 'Set ✅' : 'Not set ❌'}`);
  
  if (!process.env.LEMON_SQUEEZY_API_KEY) {
    console.log('\n❌ ERROR: LEMON_SQUEEZY_API_KEY not found in .env.local');
    console.log('   Please add your Lemon Squeezy API key to .env.local');
    return;
  }
  
  // Show how to create test order
  await createTestOrder();
  
  // Run individual test cases
  console.log('\n\n🧪 Running test cases...');
  for (const testCase of TEST_CASES) {
    await runTest(testCase);
  }
  
  // Test rate limiting
  await testRateLimit();
  
  console.log('\n✅ All tests completed!');
  console.log('\n📋 Integration checklist:');
  console.log('   [ ] LEMON_SQUEEZY_API_KEY set in .env.local');
  console.log('   [ ] User is logged in (authenticated)');
  console.log('   [ ] Created test order in Lemon Squeezy (any email)');
  console.log('   [ ] Updated test_order_123 with actual order ID');
  console.log('   [ ] Added session token to test script (for automated tests)');
  console.log('   [ ] Checked user_credits table after verification');
  console.log('   [ ] Confirmed redirect to /billing?success=true');
  console.log('\n🔒 Security Model:');
  console.log('   - Authentication required (no anonymous access)');
  console.log('   - Order applied to authenticated user');
  console.log('   - Payment email independent from app email');
  console.log('   - Same order cannot be used twice');
}

// Run tests
runAllTests().catch(console.error);
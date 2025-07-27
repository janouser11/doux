const http = require('http');
const { createClient } = require('@supabase/supabase-js');
const { testUserId, webhookPayloads, generateSignature } = require('./fixtures/webhook-payloads');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Test configuration
const WEBHOOK_SECRET = process.env.LEMONSQUEEZY_WEBHOOK_SECRET || '84fdae2fc2da0e6c5c64a4aaf61e821dee0';
const API_HOST = process.env.TEST_API_HOST || '127.0.0.1';
const API_PORT = process.env.TEST_API_PORT || 3000;

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

// Helper function to make HTTP requests
const makeRequest = (options, body) => {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          data: data ? JSON.parse(data) : null
        });
      });
    });
    
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
};

// Database verification functions
async function verifyUserCredits(userId, expectedState) {
  console.log(`${colors.cyan}📊 Verifying database state for user: ${userId}${colors.reset}`);
  
  let query = supabase.from('user_credits').select('*');
  
  if (userId === 'single-user' || !userId) {
    query = query.is('user_id', null);
  } else {
    query = query.eq('user_id', userId);
  }
  
  const { data, error } = await query.single();
  
  if (error) {
    console.log(`${colors.red}❌ Database query error: ${error.message}${colors.reset}`);
    return false;
  }
  
  console.log(`${colors.blue}Current state:${colors.reset}`, data);
  
  // Verify expected fields
  let allMatch = true;
  for (const [key, value] of Object.entries(expectedState)) {
    if (data[key] !== value) {
      console.log(`${colors.red}❌ Mismatch: ${key} - Expected: ${value}, Got: ${data[key]}${colors.reset}`);
      allMatch = false;
    } else {
      console.log(`${colors.green}✅ Match: ${key} = ${value}${colors.reset}`);
    }
  }
  
  return allMatch;
}

async function verifyEventLogged(eventType, eventId) {
  console.log(`${colors.cyan}📋 Verifying event logged: ${eventType}${colors.reset}`);
  
  const { data, error } = await supabase
    .from('subscription_events')
    .select('*')
    .eq('event_type', eventType)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  
  if (error) {
    console.log(`${colors.red}❌ Event query error: ${error.message}${colors.reset}`);
    return false;
  }
  
  if (data && data.event_data?.data?.id === eventId) {
    console.log(`${colors.green}✅ Event logged successfully${colors.reset}`);
    return true;
  }
  
  console.log(`${colors.red}❌ Event not found or mismatch${colors.reset}`);
  return false;
}

// Test scenarios
async function testScenario(name, payload, expectedStatus, expectedDbState, options = {}) {
  console.log(`\n${colors.bright}${colors.magenta}=== Testing: ${name} ===${colors.reset}`);
  
  const payloadString = JSON.stringify(payload);
  let signature = options.invalidSignature ? 'invalid-signature' : null;
  
  if (!options.noSignature && !options.invalidSignature) {
    signature = generateSignature(payload, WEBHOOK_SECRET);
  }
  
  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payloadString)
  };
  
  if (signature) {
    headers['X-Signature'] = signature;
  }
  
  try {
    const response = await makeRequest({
      hostname: API_HOST,
      port: API_PORT,
      path: '/api/webhooks/lemonsqueezy',
      method: 'POST',
      headers
    }, payloadString);
    
    console.log(`${colors.yellow}Response status: ${response.status}${colors.reset}`);
    console.log(`${colors.yellow}Response data:${colors.reset}`, response.data);
    
    const statusMatch = response.status === expectedStatus;
    console.log(`${colors.bright}Status check: ${statusMatch ? '✅ PASS' : '❌ FAIL'}${colors.reset}`);
    
    // Database verification if webhook was successful
    let dbMatch = true;
    if (response.status === 200 && expectedDbState) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for DB update
      
      const userId = payload.meta?.custom_data?.user_id || null;
      dbMatch = await verifyUserCredits(userId, expectedDbState);
      
      // Also verify event was logged
      const eventLogged = await verifyEventLogged(payload.meta.event_name, payload.data.id);
      dbMatch = dbMatch && eventLogged;
    }
    
    return statusMatch && dbMatch;
    
  } catch (error) {
    console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
    return false;
  }
}

// Setup test user
async function setupTestUser(userId) {
  console.log(`\n${colors.cyan}🔧 Setting up test user: ${userId}${colors.reset}`);
  
  // Delete existing test user data
  if (userId === 'single-user') {
    await supabase.from('user_credits').delete().is('user_id', null);
  } else {
    await supabase.from('user_credits').delete().eq('user_id', userId);
  }
  
  // Create fresh test user
  const { error } = await supabase.from('user_credits').insert({
    user_id: userId === 'single-user' ? null : userId,
    subscription_tier: 'free',
    daily_limit: 10,
    credits_used: 0,
    subscription_status: null,
    customer_id: null,
    subscription_id: null
  });
  
  if (error) {
    console.error(`${colors.red}Setup error: ${error.message}${colors.reset}`);
    return false;
  }
  
  console.log(`${colors.green}✅ Test user created${colors.reset}`);
  return true;
}

// Cleanup test data
async function cleanupTestData() {
  console.log(`\n${colors.cyan}🧹 Cleaning up test data${colors.reset}`);
  
  // Clean up test users
  await supabase.from('user_credits').delete().eq('user_id', testUserId);
  await supabase.from('user_credits').delete().is('user_id', null);
  
  // Clean up test events (optional - keep for debugging)
  // await supabase.from('subscription_events')
  //   .delete()
  //   .like('event_data->data->id', 'test%');
  
  console.log(`${colors.green}✅ Cleanup complete${colors.reset}`);
}

// Main test runner
async function runTests() {
  console.log(`${colors.bright}${colors.blue}🧪 Enhanced Lemon Squeezy Webhook Testing${colors.reset}`);
  console.log(`${colors.yellow}API: http://${API_HOST}:${API_PORT}${colors.reset}`);
  console.log(`${colors.yellow}Webhook Secret: ${WEBHOOK_SECRET.substring(0, 10)}...${colors.reset}\n`);
  
  const results = [];
  
  // Test 1: Security - Missing signature
  results.push(await testScenario(
    'Security: Missing signature',
    webhookPayloads.orderCreated,
    401,
    null,
    { noSignature: true }
  ));
  
  // Test 2: Security - Invalid signature
  results.push(await testScenario(
    'Security: Invalid signature',
    webhookPayloads.orderCreated,
    401,
    null,
    { invalidSignature: true }
  ));
  
  // Test 3: New purchase - Order created
  await setupTestUser(testUserId);
  results.push(await testScenario(
    'New Purchase: Order created',
    webhookPayloads.orderCreated,
    200,
    {
      subscription_tier: 'pro',
      daily_limit: 1000,
      subscription_status: 'active'
    }
  ));
  
  // Test 4: Subscription created
  results.push(await testScenario(
    'Subscription: Created',
    webhookPayloads.subscriptionCreated,
    200,
    {
      subscription_tier: 'pro',
      subscription_status: 'active',
      subscription_id: 'sub_1'
    }
  ));
  
  // Test 5: Subscription renewal
  results.push(await testScenario(
    'Subscription: Payment success (renewal)',
    webhookPayloads.subscriptionPaymentSuccess,
    200,
    {
      subscription_tier: 'pro',
      subscription_status: 'active'
    }
  ));
  
  // Test 6: Subscription cancelled
  results.push(await testScenario(
    'Subscription: Cancelled',
    webhookPayloads.subscriptionCancelled,
    200,
    {
      subscription_tier: 'free',
      daily_limit: 10,
      subscription_status: 'cancelled'
    }
  ));
  
  // Test 7: Single-user mode
  await setupTestUser('single-user');
  results.push(await testScenario(
    'Single-user mode: Order created',
    webhookPayloads.singleUserOrder,
    200,
    {
      subscription_tier: 'pro',
      daily_limit: 1000,
      subscription_status: 'active'
    }
  ));
  
  // Test 8: Missing custom data
  results.push(await testScenario(
    'Edge case: Missing custom data',
    webhookPayloads.missingCustomData,
    200,
    null // Will default to single-user mode
  ));
  
  // Cleanup
  await cleanupTestData();
  
  // Summary
  console.log(`\n${colors.bright}${colors.cyan}=== Test Summary ===${colors.reset}`);
  const passed = results.filter(r => r).length;
  const failed = results.length - passed;
  
  console.log(`${colors.green}✅ Passed: ${passed}${colors.reset}`);
  console.log(`${colors.red}❌ Failed: ${failed}${colors.reset}`);
  console.log(`${colors.yellow}📊 Total: ${results.length}${colors.reset}`);
  
  if (failed === 0) {
    console.log(`\n${colors.bright}${colors.green}🎉 All tests passed!${colors.reset}`);
    process.exit(0);
  } else {
    console.log(`\n${colors.bright}${colors.red}❌ Some tests failed${colors.reset}`);
    process.exit(1);
  }
}

// Check if app is running
async function checkAppRunning() {
  try {
    const response = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: API_HOST,
        port: API_PORT,
        path: '/api/webhooks/lemonsqueezy',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      }, (res) => {
        resolve({ status: res.statusCode });
      });
      
      req.on('error', reject);
      req.write('{"test":true}');
      req.end();
    });
    
    // Should return 401 for unsigned request
    return response.status === 401;
  } catch (error) {
    return false;
  }
}

// Main execution
(async () => {
  const appRunning = await checkAppRunning();
  if (!appRunning) {
    console.error(`${colors.red}❌ App is not running on http://${API_HOST}:${API_PORT}${colors.reset}`);
    console.error(`${colors.yellow}Please run: npm run dev${colors.reset}`);
    process.exit(1);
  }
  
  await runTests();
})();
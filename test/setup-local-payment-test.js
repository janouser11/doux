const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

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

// Valid UUID for testing
const testUserId = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

// Test users configuration
const testUsers = [
  {
    id: testUserId,
    name: 'Test User (Multi-tenant)',
    email: 'test@example.com',
    scenario: 'multi-tenant'
  },
  {
    id: 'single-user',
    name: 'Single User Mode',
    email: null,
    scenario: 'single-user'
  },
  {
    id: '6ba7b810-9dad-11d1-80b4-00c04fd430c8', // Another valid UUID
    name: 'Existing Pro User',
    email: 'pro@example.com',
    scenario: 'existing-pro'
  }
];

async function setupTestUser(user) {
  console.log(`${colors.cyan}👤 Setting up: ${user.name}${colors.reset}`);
  
  // Clean up existing data
  if (user.id === 'single-user') {
    await supabase.from('user_credits').delete().is('user_id', null);
  } else {
    await supabase.from('user_credits').delete().eq('user_id', user.id);
  }
  
  // Create user based on scenario
  let userData = {
    user_id: user.id === 'single-user' ? null : user.id,
    subscription_tier: 'free',
    daily_limit: 10,
    credits_used: 0,
    subscription_status: null,
    customer_id: null,
    subscription_id: null
  };
  
  if (user.scenario === 'existing-pro') {
    userData = {
      ...userData,
      subscription_tier: 'pro',
      daily_limit: 1000,
      subscription_status: 'active',
      customer_id: '99999',
      subscription_id: 'sub_existing_1'
    };
  }
  
  const { error } = await supabase.from('user_credits').insert(userData);
  
  if (error) {
    console.log(`${colors.red}❌ Error: ${error.message}${colors.reset}`);
    return false;
  }
  
  console.log(`${colors.green}✅ Created: ${user.name}${colors.reset}`);
  return true;
}

async function createTestState() {
  console.log(`${colors.cyan}📊 Creating test state snapshot...${colors.reset}`);
  
  // Get all test users
  const { data: users, error } = await supabase
    .from('user_credits')
    .select('*')
    .or(`user_id.eq.${testUserId},user_id.eq.6ba7b810-9dad-11d1-80b4-00c04fd430c8,user_id.is.null`);
  
  if (error) {
    console.log(`${colors.red}❌ Error reading state: ${error.message}${colors.reset}`);
    return;
  }
  
  // Save state to file
  const statePath = path.join(process.cwd(), 'test', '.test-state.json');
  const state = {
    timestamp: new Date().toISOString(),
    users: users,
    environment: {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      webhookSecret: process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.substring(0, 10) + '...'
    }
  };
  
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  console.log(`${colors.green}✅ State saved to: test/.test-state.json${colors.reset}`);
}

async function verifyWebhookEndpoint() {
  console.log(`${colors.cyan}🔍 Verifying webhook endpoint...${colors.reset}`);
  
  try {
    const response = await fetch('http://localhost:3000/api/webhooks/lemonsqueezy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ test: true })
    });
    
    if (response.status === 401) {
      console.log(`${colors.green}✅ Webhook endpoint responding correctly (401 for unsigned request)${colors.reset}`);
      return true;
    } else {
      console.log(`${colors.yellow}⚠️  Unexpected response: ${response.status}${colors.reset}`);
      return false;
    }
  } catch (error) {
    console.log(`${colors.red}❌ Cannot reach webhook endpoint. Is the dev server running?${colors.reset}`);
    console.log(`${colors.yellow}Run: npm run dev${colors.reset}`);
    return false;
  }
}

async function main() {
  console.log(`${colors.bright}${colors.magenta}🚀 Setting Up Local Payment Testing Environment${colors.reset}\n`);
  
  // Check environment
  if (!process.env.LEMONSQUEEZY_WEBHOOK_SECRET) {
    console.log(`${colors.red}❌ Missing LEMONSQUEEZY_WEBHOOK_SECRET in .env.local${colors.reset}`);
    process.exit(1);
  }
  
  // Verify webhook endpoint
  const endpointOk = await verifyWebhookEndpoint();
  if (!endpointOk) {
    console.log(`\n${colors.yellow}⚠️  Setup incomplete - webhook endpoint not accessible${colors.reset}`);
  }
  
  // Setup test users
  console.log(`\n${colors.bright}Creating test users...${colors.reset}`);
  for (const user of testUsers) {
    await setupTestUser(user);
  }
  
  // Create state snapshot
  await createTestState();
  
  // Display summary
  console.log(`\n${colors.bright}${colors.green}✅ Test environment ready!${colors.reset}\n`);
  
  console.log(`${colors.cyan}Available test commands:${colors.reset}`);
  console.log(`  ${colors.blue}npm run test:webhooks${colors.reset} - Quick webhook test`);
  console.log(`  ${colors.blue}npm run test:webhooks:enhanced${colors.reset} - Full test suite`);
  console.log(`  ${colors.blue}npm run webhook:simulate new-purchase${colors.reset} - Simulate purchase flow`);
  console.log(`  ${colors.blue}npm run webhook:simulate renewal${colors.reset} - Simulate renewal`);
  console.log(`  ${colors.blue}npm run webhook:simulate cancellation${colors.reset} - Simulate cancellation`);
  console.log(`  ${colors.blue}npm run test:payments:reset${colors.reset} - Reset test data`);
  
  console.log(`\n${colors.cyan}Test users created:${colors.reset}`);
  testUsers.forEach(user => {
    console.log(`  • ${user.name} (${user.id})`);
  });
}

// Run setup
main().catch(error => {
  console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  process.exit(1);
});
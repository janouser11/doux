const http = require('http');
const { createClient } = require('@supabase/supabase-js');
const { testUserId, webhookPayloads, generateSignature } = require('./fixtures/webhook-payloads');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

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

// Helper to make webhook calls
async function sendWebhook(payload) {
  const payloadString = JSON.stringify(payload);
  const signature = generateSignature(payload, WEBHOOK_SECRET);
  
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: API_HOST,
      port: API_PORT,
      path: '/api/webhooks/lemonsqueezy',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payloadString),
        'X-Signature': signature
      }
    }, (res) => {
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
    req.write(payloadString);
    req.end();
  });
}

// Simulate delay between events
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Display user state
async function displayUserState(userId) {
  let query = supabase.from('user_credits').select('*');
  
  if (userId === 'single-user' || !userId) {
    query = query.is('user_id', null);
  } else {
    query = query.eq('user_id', userId);
  }
  
  const { data, error } = await query.single();
  
  if (error) {
    console.log(`${colors.red}Error fetching user state: ${error.message}${colors.reset}`);
    return;
  }
  
  console.log(`${colors.cyan}📊 User State:${colors.reset}`);
  console.log(`  Tier: ${colors.yellow}${data.subscription_tier}${colors.reset}`);
  console.log(`  Status: ${colors.yellow}${data.subscription_status || 'none'}${colors.reset}`);
  console.log(`  Daily Limit: ${colors.yellow}${data.daily_limit}${colors.reset}`);
  console.log(`  Customer ID: ${colors.yellow}${data.customer_id || 'none'}${colors.reset}`);
  console.log(`  Subscription ID: ${colors.yellow}${data.subscription_id || 'none'}${colors.reset}`);
}

// Simulate complete payment flow
async function simulatePaymentFlow(scenario = 'new-purchase') {
  console.log(`${colors.bright}${colors.blue}🎬 Simulating Payment Flow: ${scenario}${colors.reset}\n`);
  
  const userId = testUserId;
  
  // Setup user
  console.log(`${colors.magenta}Step 1: Setting up test user${colors.reset}`);
  
  if (userId === 'single-user') {
    await supabase.from('user_credits').delete().is('user_id', null);
  } else {
    await supabase.from('user_credits').delete().eq('user_id', userId);
  }
  
  await supabase.from('user_credits').insert({
    user_id: userId === 'single-user' ? null : userId,
    subscription_tier: 'free',
    daily_limit: 10,
    credits_used: 0
  });
  
  await displayUserState(userId);
  
  switch (scenario) {
    case 'new-purchase':
      await simulateNewPurchase(userId);
      break;
    
    case 'renewal':
      await simulateRenewal(userId);
      break;
    
    case 'cancellation':
      await simulateCancellation(userId);
      break;
    
    case 'failed-payment':
      await simulateFailedPayment(userId);
      break;
    
    default:
      console.log(`${colors.red}Unknown scenario: ${scenario}${colors.reset}`);
  }
}

async function simulateNewPurchase(userId) {
  console.log(`\n${colors.magenta}Step 2: Customer makes purchase${colors.reset}`);
  await delay(1000);
  
  // Send order created webhook
  console.log(`${colors.yellow}→ Sending order_created webhook${colors.reset}`);
  const orderPayload = JSON.parse(JSON.stringify(webhookPayloads.orderCreated));
  orderPayload.meta.custom_data.user_id = userId;
  
  const orderResponse = await sendWebhook(orderPayload);
  console.log(`${colors.green}✅ Order webhook response: ${orderResponse.status}${colors.reset}`);
  
  await delay(1000);
  await displayUserState(userId);
  
  // Send subscription created webhook
  console.log(`\n${colors.magenta}Step 3: Subscription created${colors.reset}`);
  await delay(1000);
  
  console.log(`${colors.yellow}→ Sending subscription_created webhook${colors.reset}`);
  const subPayload = JSON.parse(JSON.stringify(webhookPayloads.subscriptionCreated));
  subPayload.meta.custom_data.user_id = userId;
  
  const subResponse = await sendWebhook(subPayload);
  console.log(`${colors.green}✅ Subscription webhook response: ${subResponse.status}${colors.reset}`);
  
  await delay(1000);
  await displayUserState(userId);
  
  console.log(`\n${colors.bright}${colors.green}✨ Purchase flow completed successfully!${colors.reset}`);
}

async function simulateRenewal(userId) {
  // First set up as existing customer
  await supabase.from('user_credits').update({
    subscription_tier: 'pro',
    daily_limit: 1000,
    subscription_status: 'active',
    subscription_id: 'sub_1',
    customer_id: '12345'
  }).eq('user_id', userId);
  
  console.log(`\n${colors.magenta}Step 2: Subscription renewal${colors.reset}`);
  await displayUserState(userId);
  await delay(1000);
  
  console.log(`${colors.yellow}→ Sending subscription_payment_success webhook${colors.reset}`);
  const renewalPayload = JSON.parse(JSON.stringify(webhookPayloads.subscriptionPaymentSuccess));
  renewalPayload.meta.custom_data.user_id = userId;
  
  const response = await sendWebhook(renewalPayload);
  console.log(`${colors.green}✅ Renewal webhook response: ${response.status}${colors.reset}`);
  
  await delay(1000);
  await displayUserState(userId);
  
  console.log(`\n${colors.bright}${colors.green}✨ Renewal processed successfully!${colors.reset}`);
}

async function simulateCancellation(userId) {
  // First set up as existing customer
  await supabase.from('user_credits').update({
    subscription_tier: 'pro',
    daily_limit: 1000,
    subscription_status: 'active',
    subscription_id: 'sub_1',
    customer_id: '12345'
  }).eq('user_id', userId);
  
  console.log(`\n${colors.magenta}Step 2: Customer cancels subscription${colors.reset}`);
  await displayUserState(userId);
  await delay(1000);
  
  console.log(`${colors.yellow}→ Sending subscription_cancelled webhook${colors.reset}`);
  const cancelPayload = JSON.parse(JSON.stringify(webhookPayloads.subscriptionCancelled));
  cancelPayload.meta.custom_data.user_id = userId;
  
  const response = await sendWebhook(cancelPayload);
  console.log(`${colors.green}✅ Cancellation webhook response: ${response.status}${colors.reset}`);
  
  await delay(1000);
  await displayUserState(userId);
  
  console.log(`\n${colors.bright}${colors.yellow}⚠️  Subscription cancelled - user reverted to free tier${colors.reset}`);
}

async function simulateFailedPayment(userId) {
  // First set up as existing customer
  await supabase.from('user_credits').update({
    subscription_tier: 'pro',
    daily_limit: 1000,
    subscription_status: 'active',
    subscription_id: 'sub_1',
    customer_id: '12345'
  }).eq('user_id', userId);
  
  console.log(`\n${colors.magenta}Step 2: Payment fails during renewal${colors.reset}`);
  await displayUserState(userId);
  await delay(1000);
  
  console.log(`${colors.yellow}→ Sending subscription_payment_failed webhook${colors.reset}`);
  const failedPayload = JSON.parse(JSON.stringify(webhookPayloads.subscriptionPaymentFailed));
  failedPayload.meta.custom_data.user_id = userId;
  
  const response = await sendWebhook(failedPayload);
  console.log(`${colors.green}✅ Failed payment webhook response: ${response.status}${colors.reset}`);
  
  await delay(1000);
  await displayUserState(userId);
  
  console.log(`\n${colors.bright}${colors.red}💳 Payment failed - customer still active but needs attention${colors.reset}`);
}

// Main execution
const scenario = process.argv[2] || 'new-purchase';
simulatePaymentFlow(scenario).catch(error => {
  console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  process.exit(1);
});
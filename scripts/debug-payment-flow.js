#!/usr/bin/env node

/**
 * Debug Payment Flow Script
 * Helps understand what's happening with Lemon Squeezy redirects
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function debugPaymentFlow() {
  console.log('=== Payment Flow Debug ===\n');

  // 1. Check Lemon Squeezy configuration
  console.log('1. Lemon Squeezy Configuration:');
  console.log('   API Key Type:', process.env.LEMONSQUEEZY_API_KEY?.includes('test_') ? 'TEST' : 'LIVE');
  console.log('   Store ID:', process.env.LEMONSQUEEZY_STORE_ID);
  console.log('   Webhook Secret:', process.env.LEMONSQUEEZY_WEBHOOK_SECRET ? '✓ Set' : '✗ Missing');
  console.log('');

  // 2. Check database for upgrade tokens
  console.log('2. Checking for upgrade tokens in database:');
  const { data: tokens, error: tokenError } = await supabase
    .from('upgrade_tokens')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(5);

  if (tokenError) {
    console.log('   Error checking tokens:', tokenError.message);
  } else if (!tokens || tokens.length === 0) {
    console.log('   No upgrade tokens found in database');
  } else {
    console.log(`   Found ${tokens.length} recent tokens:`);
    tokens.forEach(token => {
      console.log(`   - Token: ${token.token.substring(0, 8)}...`);
      console.log(`     User: ${token.user_id}`);
      console.log(`     Created: ${new Date(token.created_at).toLocaleString()}`);
      console.log(`     Used: ${token.used ? 'Yes' : 'No'}`);
    });
  }
  console.log('');

  // 3. Check recent webhook events
  console.log('3. Recent webhook events:');
  const { data: webhooks, error: webhookError } = await supabase
    .from('payment_logs')
    .select('*')
    .like('event_type', 'webhook_%')
    .order('created_at', { ascending: false })
    .limit(5);

  if (webhookError) {
    console.log('   Error checking webhooks:', webhookError.message);
  } else if (!webhooks || webhooks.length === 0) {
    console.log('   No recent webhook events found');
  } else {
    console.log(`   Found ${webhooks.length} recent webhook events:`);
    webhooks.forEach(log => {
      console.log(`   - ${log.event_type}`);
      console.log(`     Time: ${new Date(log.created_at).toLocaleString()}`);
      if (log.metadata?.webhook_type) {
        console.log(`     Type: ${log.metadata.webhook_type}`);
      }
    });
  }
  console.log('');

  // 4. Check user_credits for recent upgrades
  console.log('4. Recent subscription changes:');
  const { data: credits, error: creditsError } = await supabase
    .from('user_credits')
    .select('*')
    .eq('subscription_tier', 'pro')
    .order('updated_at', { ascending: false })
    .limit(5);

  if (creditsError) {
    console.log('   Error checking credits:', creditsError.message);
  } else if (!credits || credits.length === 0) {
    console.log('   No Pro subscriptions found');
  } else {
    console.log(`   Found ${credits.length} Pro subscriptions:`);
    credits.forEach(credit => {
      console.log(`   - User: ${credit.user_id}`);
      console.log(`     Status: ${credit.subscription_status}`);
      console.log(`     Updated: ${new Date(credit.updated_at).toLocaleString()}`);
      console.log(`     Subscription ID: ${credit.subscription_id || 'None'}`);
    });
  }
  console.log('');

  // 5. Recommendations
  console.log('5. Payment Flow Analysis:\n');

  console.log('Current Issue:');
  console.log('- Billing page expects a verification token in URL (?token=xxx)');
  console.log('- Lemon Squeezy only redirects with ?upgraded=true');
  console.log('- No token generation happens during checkout\n');

  console.log('Possible Solutions:');
  console.log('1. Remove token-based verification entirely');
  console.log('2. Use Lemon Squeezy checkout/order ID for verification');
  console.log('3. Implement subscription polling after redirect');
  console.log('4. Generate token during checkout and pass to Lemon Squeezy\n');

  console.log('Recommended Fix:');
  console.log('Update billing page to handle multiple verification methods:');
  console.log('- Check for Lemon Squeezy parameters (checkout_id, order_id)');
  console.log('- Poll subscription status if no parameters found');
  console.log('- Show processing state instead of error');
}

debugPaymentFlow().catch(console.error);
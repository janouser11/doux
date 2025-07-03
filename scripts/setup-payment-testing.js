#!/usr/bin/env node

/**
 * Payment System Testing Setup Script
 * Uses Supabase client to set up test scenarios
 */

const { createClient } = require('@supabase/supabase-js');
const readline = require('readline');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log('🧪 Payment System Test Setup');
console.log('==========================');
console.log('');
console.log('Choose a test scenario:');
console.log('1. Reset to free tier (10 credits)');
console.log('2. Set near limit (2 credits left)');
console.log('3. Set at limit (0 credits left)');
console.log('4. Upgrade to Pro (100 credits)');
console.log('5. Set Pro near limit (5 credits left)');
console.log('6. View current status');
console.log('');

rl.question('Enter your choice (1-6): ', async (choice) => {
  const userId = null; // Single-user mode

  try {
    switch (choice) {
      case '1':
        console.log('🔄 Resetting to free tier...');
        await supabase
          .from('user_credits')
          .upsert({
            user_id: userId,
            credits_used: 0,
            daily_limit: 10,
            subscription_tier: 'free',
            subscription_status: null,
            subscription_id: null,
            customer_id: null,
            credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'user_id' });
        console.log('✅ Reset to free tier with 10/10 credits');
        break;

      case '2':
        console.log('⚠️ Setting near limit...');
        await supabase
          .from('user_credits')
          .upsert({
            user_id: userId,
            credits_used: 8,
            daily_limit: 10,
            subscription_tier: 'free',
            credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'user_id' });
        console.log('✅ Set to 2/10 credits remaining (will show warnings)');
        break;

      case '3':
        console.log('🚫 Setting at limit...');
        await supabase
          .from('user_credits')
          .upsert({
            user_id: userId,
            credits_used: 10,
            daily_limit: 10,
            subscription_tier: 'free',
            credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'user_id' });
        console.log('✅ Set to 0/10 credits (chat will be disabled)');
        break;

      case '4':
        console.log('🎉 Upgrading to Pro...');
        const subId = 'test_sub_' + Math.random().toString(36).substring(7);
        const custId = 'test_cust_' + Math.random().toString(36).substring(7);
        await supabase
          .from('user_credits')
          .upsert({
            user_id: userId,
            credits_used: 0,
            daily_limit: 100,
            subscription_tier: 'pro',
            subscription_status: 'active',
            subscription_id: subId,
            customer_id: custId,
            credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'user_id' });
        console.log('✅ Upgraded to Pro with 100/100 credits');
        break;

      case '5':
        console.log('⚠️ Setting Pro near limit...');
        await supabase
          .from('user_credits')
          .upsert({
            user_id: userId,
            credits_used: 95,
            daily_limit: 100,
            subscription_tier: 'pro',
            subscription_status: 'active',
            credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'user_id' });
        console.log('✅ Set to 5/100 credits remaining');
        break;

      case '6':
        console.log('📊 Current status:');
        const { data, error } = await supabase
          .from('user_credits')
          .select('*')
          .eq('user_id', userId)
          .single();

        if (error) {
          console.error('Error fetching status:', error);
        } else if (data) {
          console.log(`   Tier: ${data.subscription_tier}`);
          console.log(`   Usage: ${data.credits_used}/${data.daily_limit}`);
          console.log(`   Remaining: ${data.daily_limit - data.credits_used}`);
          console.log(`   Status: ${data.subscription_status || 'N/A'}`);
          console.log(`   Resets: ${new Date(data.credits_reset_at).toLocaleString()}`);
        } else {
          console.log('   No credit record found. Send a chat message to initialize.');
        }
        break;

      default:
        console.log('❌ Invalid choice');
        break;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('');
  console.log('🔄 Refresh your browser to see the changes!');
  console.log('');
  console.log('📍 Quick Links:');
  console.log('   Chat: http://localhost:3000');
  console.log('   Billing: http://localhost:3000/billing');
  console.log('   Upgrade: http://localhost:3000/upgrade');

  rl.close();
});
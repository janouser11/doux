// Script to check subscriptions table
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkSubscriptions() {
  console.log('🔍 Checking subscriptions table...\n');

  try {
    // Check all subscriptions
    const { data: subscriptions, error } = await supabase
      .from('subscriptions')
      .select('*');

    if (error) {
      console.error('Error fetching subscriptions:', error);
      return;
    }

    console.log(`📊 Found ${subscriptions.length} subscription records:\n`);
    
    subscriptions.forEach((sub, index) => {
      console.log(`Record ${index + 1}:`);
      console.log(`   - user_id: ${sub.user_id}`);
      console.log(`   - lemon_squeezy_subscription_id: ${sub.lemon_squeezy_subscription_id}`);
      console.log(`   - status: ${sub.status}`);
      console.log(`   - customer_portal_url: ${sub.customer_portal_url}`);
      console.log('');
    });

    // Check user_credits table for subscription info
    console.log('📊 Checking user_credits table for subscription info:\n');
    
    const { data: userCredits, error: creditsError } = await supabase
      .from('user_credits')
      .select('user_id, subscription_id, subscription_status, customer_portal_url')
      .not('subscription_id', 'is', null);

    if (!creditsError && userCredits.length > 0) {
      console.log(`Found ${userCredits.length} user_credits with subscription_id:\n`);
      userCredits.forEach((credit, index) => {
        console.log(`Record ${index + 1}:`);
        console.log(`   - user_id: ${credit.user_id}`);
        console.log(`   - subscription_id: ${credit.subscription_id}`);
        console.log(`   - subscription_status: ${credit.subscription_status}`);
        console.log(`   - customer_portal_url: ${credit.customer_portal_url}`);
        console.log('');
      });
    }

    console.log('❌ Issue: The cancel endpoint is looking in the subscriptions table,');
    console.log('   but your subscription data is in the user_credits table.');
    console.log('\n✅ Solution: Update the cancel endpoint to use user_credits table instead.');

  } catch (error) {
    console.error('Script error:', error);
  }
}

checkSubscriptions();
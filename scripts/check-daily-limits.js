// Script to check and fix daily limits in the database
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkDailyLimits() {
  console.log('🔍 Checking daily limits in database...\n');

  try {
    // Check current user_credits data
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .is('user_id', null)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching user_credits:', error);
      return;
    }

    if (!userCredit) {
      console.log('❌ No user_credits record found');
      return;
    }

    console.log('Current user_credits data:');
    console.log('- Subscription Tier:', userCredit.subscription_tier);
    console.log('- Daily Limit:', userCredit.daily_limit);
    console.log('- Credits Used:', userCredit.credits_used);
    console.log('- Subscription Status:', userCredit.subscription_status);
    console.log('- Reset At:', userCredit.credits_reset_at);

    // Check if daily limit matches expected values
    let expectedLimit;
    if (userCredit.subscription_tier === 'pro') {
      expectedLimit = 100;
    } else if (userCredit.subscription_tier === 'free') {
      expectedLimit = 10;
    }

    if (expectedLimit && userCredit.daily_limit !== expectedLimit) {
      console.log(`\n⚠️  Daily limit mismatch!`);
      console.log(`   Expected: ${expectedLimit} for ${userCredit.subscription_tier} tier`);
      console.log(`   Actual: ${userCredit.daily_limit}`);
      
      console.log('\n🔧 Fixing daily limit...');
      const { error: updateError } = await supabase
        .from('user_credits')
        .update({ daily_limit: expectedLimit })
        .is('user_id', null);

      if (updateError) {
        console.error('Failed to update daily_limit:', updateError);
      } else {
        console.log(`✅ Daily limit updated to ${expectedLimit}`);
      }
    } else {
      console.log(`\n✅ Daily limit is correct: ${userCredit.daily_limit} for ${userCredit.subscription_tier} tier`);
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

checkDailyLimits();
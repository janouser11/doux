// Script to debug credit display issues
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function debugCreditDisplay() {
  console.log('🔍 Debugging Credit Display Issues...\n');

  try {
    // 1. Check database values
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .is('user_id', null)
      .single();

    if (error) {
      console.error('Error fetching user_credits:', error);
      return;
    }

    console.log('📊 Database Values:');
    console.log(`   - Subscription Tier: ${userCredit.subscription_tier}`);
    console.log(`   - Daily Limit: ${userCredit.daily_limit}`);
    console.log(`   - Credits Used: ${userCredit.credits_used}`);
    console.log(`   - Remaining: ${userCredit.daily_limit - userCredit.credits_used}`);

    // 2. Simulate API response
    console.log('\n🌐 API /api/user/credits would return:');
    const apiResponse = {
      credits_used: userCredit.credits_used,
      daily_limit: userCredit.daily_limit,
      subscription_tier: userCredit.subscription_tier,
      reset_at: userCredit.credits_reset_at,
      can_use_ai: userCredit.credits_used < userCredit.daily_limit,
      remaining: userCredit.daily_limit - userCredit.credits_used,
      cached: false
    };
    console.log(JSON.stringify(apiResponse, null, 2));

    // 3. Expected display values
    console.log('\n✅ Expected UI Display:');
    console.log(`   - Main Display: "${userCredit.credits_used}/${userCredit.daily_limit}"`);
    console.log(`   - Tooltip: "${userCredit.credits_used} of ${userCredit.daily_limit} operations used"`);
    console.log(`   - Billing Page: "${userCredit.credits_used} / ${userCredit.daily_limit} used today"`);

    // 4. Troubleshooting steps
    console.log('\n🔧 Troubleshooting Steps:');
    console.log('1. Clear browser localStorage:');
    console.log('   - Open DevTools Console');
    console.log('   - Run: localStorage.removeItem("credit-store")');
    console.log('   - Refresh the page');
    console.log('\n2. Check browser Network tab:');
    console.log('   - Look for /api/user/credits request');
    console.log('   - Verify it returns daily_limit: ' + userCredit.daily_limit);
    console.log('\n3. Check browser Console:');
    console.log('   - Look for "Credit status data:" log');
    console.log('   - Verify it shows correct daily_limit');

    if (userCredit.daily_limit !== 100 && userCredit.subscription_tier === 'pro') {
      console.log('\n⚠️  WARNING: Pro user has wrong daily limit!');
      console.log('   Run: node scripts/check-daily-limits.js');
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

debugCreditDisplay();
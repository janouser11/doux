// Script to fix cache issue and verify correct data
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixCacheIssue() {
  console.log('🔧 Fixing Cache Issue...\n');

  try {
    // 1. Check the actual database state
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .is('user_id', null)
      .single();

    if (error) {
      console.error('Error fetching user_credits:', error);
      return;
    }

    console.log('📊 Current Database State:');
    console.log(`   - Subscription Tier: ${userCredit.subscription_tier}`);
    console.log(`   - Daily Limit: ${userCredit.daily_limit}`);
    console.log(`   - Credits Used: ${userCredit.credits_used}`);
    console.log(`   - Subscription Status: ${userCredit.subscription_status}`);

    // 2. Call the RPC function directly to see what it returns
    console.log('\n🔍 Testing RPC Function can_use_ai_operation:');
    const { data: rpcResult, error: rpcError } = await supabase.rpc('can_use_ai_operation', {
      p_user_id: null
    });

    if (rpcError) {
      console.error('RPC Error:', rpcError);
    } else {
      console.log('RPC Result:', JSON.stringify(rpcResult, null, 2));
    }

    // 3. Instructions to fix the issue
    console.log('\n✅ To Fix the Cache Issue:');
    console.log('\n1. In your browser, clear the localStorage:');
    console.log('   - Open DevTools Console (F12)');
    console.log('   - Run: localStorage.clear()');
    console.log('   - Or just: localStorage.removeItem("credit-store")');
    
    console.log('\n2. Clear server-side cache by restarting the dev server:');
    console.log('   - Stop the dev server (Ctrl+C)');
    console.log('   - Start it again: npm run dev');
    
    console.log('\n3. Force refresh the page:');
    console.log('   - Hard refresh: Ctrl+Shift+R (Windows/Linux) or Cmd+Shift+R (Mac)');

    console.log('\n4. The cache TTL is only 30 seconds, so it should also fix itself shortly.');

    // 4. Check if there's a mismatch
    if (userCredit.subscription_tier === 'pro' && userCredit.daily_limit !== 100) {
      console.log('\n⚠️  WARNING: Pro user has wrong daily limit!');
      console.log('   Fixing...');
      
      const { error: updateError } = await supabase
        .from('user_credits')
        .update({ daily_limit: 100 })
        .is('user_id', null);

      if (updateError) {
        console.error('Failed to update daily_limit:', updateError);
      } else {
        console.log('   ✅ Daily limit fixed to 100');
      }
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

fixCacheIssue();
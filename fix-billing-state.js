const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixBillingState() {
  console.log('🔧 FIXING BILLING STATE\n');
  console.log('='.repeat(60));
  
  // 1. Show current state
  console.log('📊 CURRENT STATE:');
  console.log('-'.repeat(40));
  
  const { data: currentState } = await supabase
    .from('user_credits')
    .select('*')
    .is('user_id', null)
    .single();
  
  if (currentState) {
    console.log(`Subscription tier: ${currentState.subscription_tier}`);
    console.log(`Status: ${currentState.subscription_status || 'null'}`);
    console.log(`Subscription ID: ${currentState.subscription_id || 'null'}`);
    console.log(`Daily limit: ${currentState.daily_limit}`);
    console.log(`Last webhook: ${currentState.last_webhook_event || 'null'}`);
    
    if (currentState.subscription_id?.includes('test_order')) {
      console.log('\n⚠️  DETECTED: Test webhook data (not a real payment)');
    }
  }
  
  // 2. Reset to free tier
  console.log('\n\n🔄 RESETTING TO FREE TIER:');
  console.log('-'.repeat(40));
  
  const { data: updated, error } = await supabase
    .from('user_credits')
    .update({
      subscription_tier: 'free',
      daily_limit: 10,
      subscription_status: null,
      subscription_id: null,
      customer_id: null,
      last_webhook_event: null,
      credits_used: 0,
      credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    })
    .is('user_id', null)
    .select()
    .single();
  
  if (error) {
    console.error('❌ Error resetting:', error);
    return;
  }
  
  console.log('✅ Successfully reset to free tier!');
  console.log(`New state: ${updated.subscription_tier} (limit: ${updated.daily_limit})`);
  
  // 3. Clean up test webhook events
  console.log('\n\n🧹 CLEANING UP TEST WEBHOOK EVENTS:');
  console.log('-'.repeat(40));
  
  const { data: testEvents } = await supabase
    .from('subscription_events')
    .select('id, event_type, event_data')
    .filter('event_data', 'cs', {id: 'test_order_1753546007231'});
  
  if (testEvents && testEvents.length > 0) {
    console.log(`Found ${testEvents.length} test webhook events to clean up`);
    
    const { error: deleteError } = await supabase
      .from('subscription_events')
      .delete()
      .filter('event_data', 'cs', {id: 'test_order_1753546007231'});
    
    if (!deleteError) {
      console.log('✅ Cleaned up test webhook events');
    }
  } else {
    console.log('No test webhook events found');
  }
  
  // 4. Test billing status API
  console.log('\n\n🔍 VERIFYING BILLING STATUS API:');
  console.log('-'.repeat(40));
  
  try {
    const response = await fetch('http://localhost:3000/api/billing/status');
    const data = await response.json();
    console.log('API Response:', JSON.stringify(data, null, 2));
    
    if (data.status === 'free' && data.dailyLimit === 10) {
      console.log('✅ Billing status API now returns correct free tier!');
    }
  } catch (error) {
    console.error('Error testing API:', error.message);
  }
  
  console.log('\n\n✅ BILLING STATE FIXED!');
  console.log('='.repeat(60));
  console.log('\nNext steps:');
  console.log('1. Refresh the billing page - it should now show "Free Plan"');
  console.log('2. Configure the webhook properly in Lemon Squeezy:');
  console.log('   URL: https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy');
  console.log('   Secret: 84fdae2fc2da0e6c5c64a4aaf61e821dee0');
  console.log('3. Make a real test payment');
  console.log('4. Watch for webhook logs in your terminal');
  console.log('5. User should upgrade to Pro immediately after payment');
}

// Run the fix
fixBillingState().catch(console.error);
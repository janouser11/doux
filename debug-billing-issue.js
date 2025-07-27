const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function debugBillingIssue() {
  console.log('🔍 BILLING SYSTEM DEBUG - COMPLETE INVESTIGATION\n');
  console.log('='.repeat(60));
  
  // 1. Check current user_credits state
  console.log('\n1️⃣ CHECKING CURRENT USER_CREDITS STATE:');
  console.log('-'.repeat(40));
  
  const { data: userCredits, error: creditsError } = await supabase
    .from('user_credits')
    .select('*')
    .or('user_id.is.null,user_id.eq.single-user')
    .order('updated_at', { ascending: false });
  
  if (creditsError) {
    console.error('Error fetching user_credits:', creditsError);
  } else {
    console.log(`Found ${userCredits.length} user_credits rows:`);
    userCredits.forEach((row, index) => {
      console.log(`\nRow ${index + 1}:`);
      console.log(`  user_id: ${row.user_id === null ? 'NULL' : row.user_id}`);
      console.log(`  subscription_tier: ${row.subscription_tier}`);
      console.log(`  subscription_status: ${row.subscription_status || 'null'}`);
      console.log(`  daily_limit: ${row.daily_limit}`);
      console.log(`  subscription_id: ${row.subscription_id || 'null'}`);
      console.log(`  customer_id: ${row.customer_id || 'null'}`);
      console.log(`  last_webhook_event: ${row.last_webhook_event || 'null'}`);
      console.log(`  updated_at: ${row.updated_at}`);
      console.log(`  created_at: ${row.created_at}`);
    });
  }
  
  // 2. Check ALL user_credits rows
  console.log('\n\n2️⃣ CHECKING ALL USER_CREDITS ROWS:');
  console.log('-'.repeat(40));
  
  const { count: totalCount } = await supabase
    .from('user_credits')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Total user_credits rows in database: ${totalCount}`);
  
  const { data: allCredits } = await supabase
    .from('user_credits')
    .select('user_id, subscription_tier, subscription_status, subscription_id, updated_at')
    .order('updated_at', { ascending: false })
    .limit(5);
  
  console.log('\nLatest 5 rows:');
  allCredits?.forEach((row, index) => {
    console.log(`${index + 1}. user_id: ${row.user_id || 'NULL'}, tier: ${row.subscription_tier}, status: ${row.subscription_status || 'null'}, sub_id: ${row.subscription_id || 'null'}`);
  });
  
  // 3. Check webhook events
  console.log('\n\n3️⃣ CHECKING WEBHOOK EVENTS:');
  console.log('-'.repeat(40));
  
  const { count: eventCount } = await supabase
    .from('subscription_events')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Total webhook events: ${eventCount || 0}`);
  
  if (eventCount > 0) {
    const { data: events } = await supabase
      .from('subscription_events')
      .select('event_type, processed_at, event_data')
      .order('processed_at', { ascending: false })
      .limit(5);
    
    console.log('\nLatest 5 events:');
    events?.forEach((event, index) => {
      console.log(`${index + 1}. ${event.event_type} at ${event.processed_at}`);
      console.log(`   Data preview: ${JSON.stringify(event.event_data).substring(0, 100)}...`);
    });
  }
  
  // 4. Look for the specific subscription ID
  console.log('\n\n4️⃣ SEARCHING FOR SUBSCRIPTION ID: test_order_1753546007231');
  console.log('-'.repeat(40));
  
  const { data: subIdMatch } = await supabase
    .from('user_credits')
    .select('*')
    .like('subscription_id', '%1753546007231%');
  
  if (subIdMatch && subIdMatch.length > 0) {
    console.log('✅ FOUND subscription ID in user_credits!');
    console.log(JSON.stringify(subIdMatch[0], null, 2));
  } else {
    console.log('❌ Subscription ID NOT FOUND in user_credits');
  }
  
  // Check in events too
  const { data: eventMatch } = await supabase
    .from('subscription_events')
    .select('*')
    .filter('event_data', 'cs', {id: '1753546007231'});
  
  if (eventMatch && eventMatch.length > 0) {
    console.log('\n✅ FOUND in subscription_events!');
    console.log(`Event type: ${eventMatch[0].event_type}`);
    console.log(`Processed at: ${eventMatch[0].processed_at}`);
  } else {
    console.log('❌ Subscription ID NOT FOUND in subscription_events');
  }
  
  // 5. Check for data inconsistencies
  console.log('\n\n5️⃣ CHECKING FOR DATA INCONSISTENCIES:');
  console.log('-'.repeat(40));
  
  // Check for multiple null user_id rows
  const { data: nullUserRows } = await supabase
    .from('user_credits')
    .select('id, subscription_tier, subscription_status, updated_at')
    .is('user_id', null);
  
  console.log(`Found ${nullUserRows?.length || 0} rows with NULL user_id`);
  if (nullUserRows && nullUserRows.length > 1) {
    console.log('⚠️  WARNING: Multiple NULL user_id rows detected!');
    nullUserRows.forEach((row, index) => {
      console.log(`  Row ${index + 1}: id=${row.id}, tier=${row.subscription_tier}, updated=${row.updated_at}`);
    });
  }
  
  // 6. Test billing status API directly
  console.log('\n\n6️⃣ TESTING BILLING STATUS API:');
  console.log('-'.repeat(40));
  
  try {
    const response = await fetch('http://localhost:3000/api/billing/status');
    const data = await response.json();
    console.log('API Response:', JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error calling billing status API:', error.message);
  }
  
  // 7. Summary and recommendations
  console.log('\n\n📊 SUMMARY & RECOMMENDATIONS:');
  console.log('='.repeat(60));
  
  if (userCredits && userCredits.length > 0) {
    const currentUser = userCredits[0];
    console.log(`\nCurrent state (most recent row):`);
    console.log(`- Tier: ${currentUser.subscription_tier}`);
    console.log(`- Status: ${currentUser.subscription_status || 'null'}`);
    console.log(`- Subscription ID: ${currentUser.subscription_id || 'null'}`);
    
    if (currentUser.subscription_tier === 'pro' && currentUser.subscription_id?.includes('test_order')) {
      console.log('\n⚠️  ISSUE DETECTED: User has Pro tier with a TEST order ID!');
      console.log('This suggests the manual webhook test was run, not a real payment.');
      console.log('\nRECOMMENDATION: Reset to free tier and test real payment flow.');
    }
    
    if (nullUserRows && nullUserRows.length > 1) {
      console.log('\n⚠️  ISSUE DETECTED: Multiple NULL user_id rows!');
      console.log('RECOMMENDATION: Clean up duplicate rows.');
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('🔍 DEBUG COMPLETE\n');
}

// Run the debug
debugBillingIssue().catch(console.error);
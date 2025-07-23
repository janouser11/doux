#!/usr/bin/env node

/**
 * Script to manually fix subscription data for testing
 * This simulates what the webhook should have done
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixSubscriptionData() {
  console.log('🔧 Fixing subscription data...\n');
  
  // Get Pro users without subscription_id
  const { data: proUsers, error } = await supabase
    .from('user_credits')
    .select('*')
    .eq('subscription_tier', 'pro')
    .is('subscription_id', null);
  
  if (error) {
    console.error('Error fetching pro users:', error);
    return;
  }
  
  if (!proUsers || proUsers.length === 0) {
    console.log('No Pro users found with missing subscription_id');
    return;
  }
  
  console.log(`Found ${proUsers.length} Pro users with missing subscription data`);
  
  // For testing, let's update with a dummy subscription ID
  // In production, this would come from the webhook
  for (const user of proUsers) {
    const testSubscriptionId = `sub_test_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const testCustomerId = `cus_test_${Math.random().toString(36).substring(7)}`;
    
    console.log(`\nUpdating user: ${user.user_id}`);
    console.log(`  Setting subscription_id: ${testSubscriptionId}`);
    console.log(`  Setting customer_id: ${testCustomerId}`);
    
    const { error: updateError } = await supabase
      .from('user_credits')
      .update({
        subscription_id: testSubscriptionId,
        customer_id: testCustomerId,
        subscription_status: 'active',
        updated_at: new Date().toISOString()
      })
      .eq('user_id', user.user_id);
    
    if (updateError) {
      console.error('  ❌ Update failed:', updateError);
    } else {
      console.log('  ✅ Updated successfully');
    }
  }
  
  console.log('\n✅ Done! Your Pro users now have subscription IDs for testing.');
  console.log('\nNote: These are test IDs. Real IDs come from Lemon Squeezy webhooks.');
  console.log('The cancel button should now work for direct cancellation.');
}

fixSubscriptionData();
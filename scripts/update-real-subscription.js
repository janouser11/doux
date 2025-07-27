#!/usr/bin/env node

/**
 * Updates the database with a real Lemon Squeezy test subscription ID
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function updateRealSubscription() {
  console.log('🔄 Updating database with real Lemon Squeezy subscription...\n');
  
  // Use one of the real test subscription IDs we found
  const realSubscriptionId = '1360096'; // The most recent test subscription
  const realCustomerId = '1625843'; // You may need to get this from the Lemon Squeezy dashboard
  
  const { data, error } = await supabase
    .from('user_credits')
    .update({
      subscription_id: realSubscriptionId,
      customer_id: realCustomerId,
      subscription_status: 'active',
      updated_at: new Date().toISOString(),
    })
    .eq('subscription_tier', 'pro')
    .select()
    .single();
    
  if (error) {
    console.error('Failed to update:', error);
  } else {
    console.log('✅ Updated successfully!');
    console.log('New subscription ID:', realSubscriptionId);
    console.log('\nYou can now test cancellation with a real Lemon Squeezy subscription!');
  }
}

updateRealSubscription();
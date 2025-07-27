#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkSubscriptionData() {
  console.log('🔍 Checking subscription data...\n');
  
  // Get all users with Pro subscription
  const { data: proUsers, error } = await supabase
    .from('user_credits')
    .select('*')
    .eq('subscription_tier', 'pro');
  
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }
  
  console.log(`Found ${proUsers?.length || 0} Pro users\n`);
  
  proUsers?.forEach(user => {
    console.log(`User: ${user.user_id}`);
    console.log(`  Subscription ID: ${user.subscription_id || 'NULL'}`);
    console.log(`  Customer ID: ${user.customer_id || 'NULL'}`);
    console.log(`  Status: ${user.subscription_status}`);
    console.log(`  Expires: ${user.subscription_expires_at || 'NULL'}`);
    console.log('');
  });
}

checkSubscriptionData();
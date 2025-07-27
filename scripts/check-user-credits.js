#!/usr/bin/env node
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkUserCredits() {
  // Check your specific user - you'll need to provide your tenant_id
  const userId = process.argv[2];
  
  if (!userId) {
    console.log('Usage: node scripts/check-user-credits.js <user_id>');
    console.log('\nChecking all users with cancelled status instead...\n');
    
    const { data: users, error } = await supabase
      .from('user_credits')
      .select('*')
      .eq('subscription_status', 'cancelled');
      
    if (error) {
      console.error('Error:', error);
      return;
    }
    
    console.log('Users with cancelled status:');
    users?.forEach(user => {
      console.log(`\nUser ID: ${user.user_id}`);
      console.log(`  Subscription Tier: ${user.subscription_tier}`);
      console.log(`  Daily Limit: ${user.daily_limit}`);
      console.log(`  Subscription Status: ${user.subscription_status}`);
      console.log(`  Subscription ID: ${user.subscription_id}`);
      console.log(`  Customer Portal URL: ${user.customer_portal_url}`);
    });
    return;
  }
  
  const { data: user, error } = await supabase
    .from('user_credits')
    .select('*')
    .eq('user_id', userId)
    .single();
    
  if (error) {
    console.error('Error fetching user:', error);
    return;
  }
  
  console.log('User Credits Data:');
  console.log(JSON.stringify(user, null, 2));
}

checkUserCredits().catch(console.error);
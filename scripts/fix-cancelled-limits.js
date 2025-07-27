#!/usr/bin/env node
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixCancelledLimits() {
  console.log('🔍 Finding users with cancelled status but reduced limits...');
  
  // Find users who are cancelled but have been downgraded to 10 credits
  const { data: users, error } = await supabase
    .from('user_credits')
    .select('*')
    .eq('subscription_status', 'cancelled')
    .eq('daily_limit', 10)
    .not('subscription_id', 'is', null);
    
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }
  
  console.log(`Found ${users?.length || 0} users with cancelled status and reduced limits`);
  
  for (const user of users || []) {
    console.log(`\n📋 Fixing user ${user.user_id}...`);
    console.log(`Current: Tier=${user.subscription_tier}, Limit=${user.daily_limit}, Status=${user.subscription_status}`);
    
    // Restore Pro benefits for cancelled users
    const { error: updateError } = await supabase
      .from('user_credits')
      .update({
        subscription_tier: 'pro',
        daily_limit: 100,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', user.user_id);
      
    if (updateError) {
      console.error(`❌ Failed to update user ${user.user_id}:`, updateError);
    } else {
      console.log(`✅ Updated user ${user.user_id} - restored Pro benefits until expiration`);
    }
  }
  
  // Also fix the customer portal URLs while we're at it
  console.log('\n🔍 Checking for missing customer portal URLs...');
  
  const { data: missingPortalUsers, error: portalError } = await supabase
    .from('user_credits')
    .select('*')
    .in('subscription_status', ['active', 'cancelled'])
    .not('customer_id', 'is', null)
    .is('customer_portal_url', null);
    
  if (!portalError && missingPortalUsers?.length > 0) {
    console.log(`Found ${missingPortalUsers.length} users missing portal URLs`);
    
    for (const user of missingPortalUsers) {
      console.log(`\n📋 Fetching portal URL for user ${user.user_id}...`);
      
      try {
        const response = await fetch(
          `https://api.lemonsqueezy.com/v1/customers/${user.customer_id}`,
          {
            headers: {
              Accept: 'application/vnd.api+json',
              'Content-Type': 'application/vnd.api+json',
              Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
            },
          }
        );
        
        if (response.ok) {
          const result = await response.json();
          const portalUrl = result.data?.attributes?.urls?.customer_portal;
          
          if (portalUrl) {
            const { error: updateError } = await supabase
              .from('user_credits')
              .update({
                customer_portal_url: portalUrl,
                updated_at: new Date().toISOString()
              })
              .eq('user_id', user.user_id);
              
            if (!updateError) {
              console.log(`✅ Added portal URL for user ${user.user_id}`);
            }
          }
        }
      } catch (error) {
        console.error(`Failed to fetch portal URL:`, error.message);
      }
    }
  }
  
  console.log('\n✅ Finished fixing cancelled subscriptions');
}

fixCancelledLimits().catch(console.error);
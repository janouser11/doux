#!/usr/bin/env node
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function getCustomerPortalUrl(customerId) {
  try {
    const response = await fetch(
      `https://api.lemonsqueezy.com/v1/customers/${customerId}`,
      {
        headers: {
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        },
      }
    );
    
    if (!response.ok) {
      console.error('Failed to fetch customer:', response.status);
      return null;
    }
    
    const result = await response.json();
    return result.data?.attributes?.urls?.customer_portal || null;
  } catch (error) {
    console.error('Error fetching customer portal URL:', error);
    return null;
  }
}

async function updateCustomerPortalUrls() {
  console.log('🔍 Fetching users with active subscriptions but missing portal URLs...');
  
  // Get all users with active subscriptions but no portal URL
  const { data: users, error } = await supabase
    .from('user_credits')
    .select('*')
    .eq('subscription_status', 'active')
    .not('customer_id', 'is', null)
    .is('customer_portal_url', null);
    
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }
  
  console.log(`Found ${users?.length || 0} users with missing portal URLs`);
  
  for (const user of users || []) {
    console.log(`\n📋 Processing user ${user.user_id}...`);
    console.log(`Customer ID: ${user.customer_id}`);
    
    const portalUrl = await getCustomerPortalUrl(user.customer_id);
    
    if (portalUrl) {
      console.log(`✅ Found portal URL: ${portalUrl}`);
      
      const { error: updateError } = await supabase
        .from('user_credits')
        .update({
          customer_portal_url: portalUrl,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.user_id);
        
      if (updateError) {
        console.error(`❌ Failed to update user ${user.user_id}:`, updateError);
      } else {
        console.log(`✅ Updated user ${user.user_id} successfully`);
      }
    } else {
      console.log(`❌ Could not fetch portal URL for customer ${user.customer_id}`);
    }
  }
  
  console.log('\n✅ Finished updating customer portal URLs');
}

updateCustomerPortalUrls().catch(console.error);
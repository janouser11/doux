// Script to get the real customer portal URL from Lemon Squeezy
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function getRealPortalUrl() {
  console.log('🔍 Fetching real customer portal URL from Lemon Squeezy...\n');

  try {
    // First, get the subscription details from database
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('subscription_id, customer_id')
      .is('user_id', null)
      .single();

    if (error || !userCredit) {
      console.error('Error fetching user_credits:', error);
      return;
    }

    console.log('📊 Current subscription data:');
    console.log(`   - subscription_id: ${userCredit.subscription_id}`);
    console.log(`   - customer_id: ${userCredit.customer_id}`);

    if (!process.env.LEMONSQUEEZY_API_KEY) {
      console.log('\n❌ No LEMONSQUEEZY_API_KEY found in environment');
      console.log('   Cannot fetch real portal URL without API key');
      return;
    }

    // Fetch subscription details from Lemon Squeezy
    console.log('\n🌐 Fetching subscription from Lemon Squeezy API...');
    
    const response = await fetch(
      `https://api.lemonsqueezy.com/v1/subscriptions/${userCredit.subscription_id}`,
      {
        headers: {
          'Accept': 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`
        }
      }
    );

    if (!response.ok) {
      console.error('❌ Failed to fetch subscription:', response.status, response.statusText);
      console.log('   This might be because:');
      console.log('   - The API key is invalid');
      console.log('   - The subscription ID doesn\'t exist');
      console.log('   - Wrong API key type (test vs live)');
      return;
    }

    const data = await response.json();
    const portalUrl = data.data?.attributes?.urls?.customer_portal;

    if (portalUrl) {
      console.log('\n✅ Found customer portal URL!');
      console.log(`   ${portalUrl}`);
      
      // Update the database with the real URL
      const { error: updateError } = await supabase
        .from('user_credits')
        .update({ customer_portal_url: portalUrl })
        .is('user_id', null);

      if (updateError) {
        console.error('Failed to update portal URL:', updateError);
      } else {
        console.log('\n✅ Updated database with real portal URL');
        console.log('   The "Manage in Lemon Squeezy" button will now work correctly!');
      }
    } else {
      console.log('\n❌ No portal URL found in subscription data');
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

getRealPortalUrl();
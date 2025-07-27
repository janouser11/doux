// Script to set generic Lemon Squeezy portal URL
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function setGenericPortalUrl() {
  console.log('🔧 Setting generic Lemon Squeezy portal URL...\n');

  try {
    // Use the generic "My Orders" page that works for any Lemon Squeezy customer
    const portalUrl = 'https://app.lemonsqueezy.com/my-orders';
    
    const { error } = await supabase
      .from('user_credits')
      .update({ 
        customer_portal_url: portalUrl
      })
      .is('user_id', null);

    if (error) {
      console.error('Failed to update customer_portal_url:', error);
    } else {
      console.log('✅ Updated customer portal URL to:', portalUrl);
      console.log('');
      console.log('ℹ️  This URL will take you to the Lemon Squeezy customer portal');
      console.log('   where you can manage all your Lemon Squeezy subscriptions.');
      console.log('   You\'ll need to log in with your Lemon Squeezy account.');
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

setGenericPortalUrl();
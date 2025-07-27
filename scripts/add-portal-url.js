// Script to add customer portal URL
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function addPortalUrl() {
  console.log('🔧 Adding customer portal URL...\n');

  try {
    // Update with a placeholder portal URL
    const { error } = await supabase
      .from('user_credits')
      .update({ 
        customer_portal_url: 'https://store.lemonsqueezy.com/billing'
      })
      .is('user_id', null);

    if (error) {
      console.error('Failed to update customer_portal_url:', error);
    } else {
      console.log('✅ Added customer portal URL');
      console.log('   You should now see "Manage in Lemon Squeezy" button');
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

addPortalUrl();
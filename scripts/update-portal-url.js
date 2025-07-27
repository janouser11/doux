// Script to update customer portal URL
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function updatePortalUrl() {
  console.log('🔧 Updating customer portal URL...\n');

  try {
    // Ask user for their store subdomain
    console.log('📝 To set the correct portal URL, we need your Lemon Squeezy store subdomain.');
    console.log('   It typically looks like: YOUR-STORE.lemonsqueezy.com');
    console.log('');
    console.log('   Common examples:');
    console.log('   - https://my-store.lemonsqueezy.com/billing');
    console.log('   - https://acme-corp.lemonsqueezy.com/billing');
    console.log('');
    
    // For now, using a generic format
    // The user should replace YOUR-STORE with their actual subdomain
    const portalUrl = 'https://YOUR-STORE.lemonsqueezy.com/billing';
    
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
      console.log('⚠️  IMPORTANT: Replace "YOUR-STORE" with your actual store subdomain');
      console.log('   You can find this in your Lemon Squeezy dashboard under Settings → Store');
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

updatePortalUrl();
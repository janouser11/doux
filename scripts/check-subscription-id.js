// Script to check subscription ID in user_credits
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkSubscriptionId() {
  console.log('🔍 Checking subscription_id in user_credits...\n');

  try {
    // Check the user_credits record with null user_id
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .is('user_id', null)
      .single();

    if (error) {
      console.error('Error fetching user_credits:', error);
      return;
    }

    console.log('📊 User Credits Record:');
    console.log(`   - user_id: ${userCredit.user_id}`);
    console.log(`   - subscription_tier: ${userCredit.subscription_tier}`);
    console.log(`   - subscription_status: ${userCredit.subscription_status}`);
    console.log(`   - subscription_id: ${userCredit.subscription_id}`);
    console.log(`   - customer_id: ${userCredit.customer_id}`);
    console.log(`   - customer_portal_url: ${userCredit.customer_portal_url}`);

    if (!userCredit.subscription_id) {
      console.log('\n❌ Issue: No subscription_id found in user_credits');
      console.log('   This is why the cancel endpoint fails.');
      
      // Let's set a test subscription_id
      console.log('\n🔧 Setting test subscription_id...');
      const { error: updateError } = await supabase
        .from('user_credits')
        .update({ 
          subscription_id: '1369075', // From your billing status response
          customer_portal_url: 'https://store.lemonsqueezy.com/billing?expires=1234567890&user=12345&signature=abc123'
        })
        .is('user_id', null);

      if (updateError) {
        console.error('Failed to update subscription_id:', updateError);
      } else {
        console.log('✅ Updated subscription_id to 1369075');
        console.log('   The cancel button should now work (though it will fail at Lemon Squeezy API)');
      }
    } else {
      console.log('\n✅ Subscription ID exists: ' + userCredit.subscription_id);
    }

  } catch (error) {
    console.error('Script error:', error);
  }
}

checkSubscriptionId();
// Script to fix the tenant credits issue
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixTenantCredits() {
  console.log('🔧 Fixing Tenant Credits Issue...\n');

  try {
    // The tenant ID that needs to be updated
    const tenantId = '6a3f2163-4240-4d8d-b94b-3dc8eaf8aa10';
    
    // Update the tenant's record to match Pro settings
    console.log(`📝 Updating user_credits for tenant: ${tenantId}`);
    
    const { data, error } = await supabase
      .from('user_credits')
      .update({
        subscription_tier: 'pro',
        daily_limit: 100,
        subscription_status: 'active',
        updated_at: new Date().toISOString()
      })
      .eq('user_id', tenantId);

    if (error) {
      console.error('Error updating user_credits:', error);
      return;
    }

    console.log('✅ Successfully updated tenant record to Pro tier');
    
    // Verify the update
    const { data: updatedRecord, error: verifyError } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', tenantId)
      .single();

    if (verifyError) {
      console.error('Error verifying update:', verifyError);
      return;
    }

    console.log('\n📊 Updated record:');
    console.log(`   - user_id: ${updatedRecord.user_id}`);
    console.log(`   - subscription_tier: ${updatedRecord.subscription_tier}`);
    console.log(`   - daily_limit: ${updatedRecord.daily_limit}`);
    console.log(`   - subscription_status: ${updatedRecord.subscription_status}`);
    
    console.log('\n✅ The dropdown should now show "0/100" instead of "0/10"');
    console.log('   Refresh your browser to see the changes.');

  } catch (error) {
    console.error('Script error:', error);
  }
}

fixTenantCredits();
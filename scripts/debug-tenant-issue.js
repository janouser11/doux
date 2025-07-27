// Script to debug tenant ID issue
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function debugTenantIssue() {
  console.log('🔍 Debugging Tenant ID Issue...\n');

  try {
    // Check all user_credits records
    const { data: allCredits, error } = await supabase
      .from('user_credits')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user_credits:', error);
      return;
    }

    console.log('📊 All user_credits records:');
    allCredits.forEach((record, index) => {
      console.log(`\nRecord ${index + 1}:`);
      console.log(`   - user_id: ${record.user_id}`);
      console.log(`   - subscription_tier: ${record.subscription_tier}`);
      console.log(`   - daily_limit: ${record.daily_limit}`);
      console.log(`   - credits_used: ${record.credits_used}`);
      console.log(`   - subscription_status: ${record.subscription_status}`);
      console.log(`   - created_at: ${record.created_at}`);
    });

    // Check if there are multiple records
    if (allCredits.length > 1) {
      console.log('\n⚠️  WARNING: Multiple user_credits records found!');
      console.log('   This might be causing the issue.');
      
      // Find the Pro record
      const proRecord = allCredits.find(r => r.subscription_tier === 'pro');
      const freeRecord = allCredits.find(r => r.subscription_tier === 'free' && r.daily_limit === 10);
      
      if (proRecord && freeRecord) {
        console.log('\n🔍 Found both Pro and Free records:');
        console.log('   Pro record user_id:', proRecord.user_id);
        console.log('   Free record user_id:', freeRecord.user_id);
        
        if (proRecord.user_id === null && freeRecord.user_id !== null) {
          console.log('\n❌ Issue identified: Pro record has null user_id, but Free record has a tenant ID');
          console.log('   The /api/user/credits endpoint is likely using the tenant ID and finding the Free record');
        }
      }
    }

    console.log('\n✅ Solutions:');
    console.log('1. Check what tenant_id is in your session:');
    console.log('   - Open browser DevTools');
    console.log('   - Go to Application → Cookies');
    console.log('   - Look for next-auth session cookie');
    console.log('   - The session should contain your tenant_id');
    
    console.log('\n2. If you have multiple records, consolidate them:');
    console.log('   - Keep only the Pro record');
    console.log('   - Delete the Free record with tenant_id');

  } catch (error) {
    console.error('Script error:', error);
  }
}

debugTenantIssue();
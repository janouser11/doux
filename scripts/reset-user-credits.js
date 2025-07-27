#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
const { config } = require('dotenv');
const { join } = require('path');

// Load environment variables
config({ path: join(__dirname, '..', '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing required environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function resetUserCredits() {
  console.log('🔧 Resetting user credits to clean free state...\n');

  const userId = '6a3f2163-4240-4d8d-b94b-3dc8eaf8aa10'; // Your user ID

  try {
    // First, get the current user data
    const { data: currentUser, error: fetchError } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (fetchError) {
      console.error('Error fetching user:', fetchError);
      return;
    }

    console.log('Current user state:');
    console.log('  Credits Used:', currentUser.credits_used);
    console.log('  Daily Limit:', currentUser.daily_limit);
    console.log('  Subscription Tier:', currentUser.subscription_tier);
    console.log('  Subscription ID:', currentUser.subscription_id || 'NULL');
    console.log('  Customer Portal URL:', currentUser.customer_portal_url || 'NULL');

    // Reset to free tier
    const { data: updatedUser, error: updateError } = await supabase
      .from('user_credits')
      .update({
        credits_used: 0,
        daily_limit: 10,
        subscription_tier: 'free',
        subscription_id: null,
        customer_id: null,
        subscription_status: null,
        customer_portal_url: null,
        subscription_renewed_at: null,
        subscription_expires_at: null,
        credits_reset_at: new Date(new Date().setHours(24, 0, 0, 0)).toISOString(), // Tomorrow at midnight
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating user:', updateError);
      return;
    }

    console.log('\n✅ User reset successfully!');
    console.log('New state:');
    console.log('  Credits Used:', updatedUser.credits_used);
    console.log('  Daily Limit:', updatedUser.daily_limit);
    console.log('  Subscription Tier:', updatedUser.subscription_tier);
    console.log('  Subscription ID:', updatedUser.subscription_id || 'NULL');
    console.log('  Customer Portal URL:', updatedUser.customer_portal_url || 'NULL');

    // Clean up the orphaned subscription record
    console.log('\n🧹 Cleaning up orphaned subscription record...');
    const { error: deleteError } = await supabase
      .from('user_credits')
      .delete()
      .eq('id', '101d82bc-f792-4b00-852d-c054c1a20831')
      .is('user_id', null);

    if (deleteError) {
      console.error('Error deleting orphaned record:', deleteError);
    } else {
      console.log('✅ Orphaned record cleaned up');
    }

  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

// Add confirmation prompt
const readline = require('readline');
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('⚠️  This will reset your user to the free tier:');
console.log('   - Credits used: 0');
console.log('   - Daily limit: 10');
console.log('   - Subscription data will be removed\n');

rl.question('Continue? (y/N): ', (answer) => {
  if (answer.toLowerCase() === 'y') {
    resetUserCredits().then(() => {
      rl.close();
    });
  } else {
    console.log('Cancelled.');
    rl.close();
  }
});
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

async function checkCurrentUser() {
  console.log('🔍 Checking most recently active user...\n');

  try {
    // Get the user with the most recent update
    const { data: user, error } = await supabase
      .from('user_credits')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      console.error('Error fetching user:', error);
      return;
    }

    console.log('Most recently active user:');
    console.log('  ID:', user.id);
    console.log('  User ID:', user.user_id);
    console.log('  Credits:', user.credits);
    console.log('  Subscription ID:', user.subscription_id || 'NULL');
    console.log('  Customer Portal URL:', user.customer_portal_url || 'NULL');
    console.log('  Last Updated:', new Date(user.updated_at).toLocaleString());
    
    if (user.user_id === '6a3f2163-4240-4d8d-b94b-3dc8eaf8aa10') {
      console.log('\n✅ This is the user you\'re testing with!');
      console.log('❌ This user has NO subscription_id or customer_portal_url');
      console.log('\nThe user with subscription data is ID: 101d82bc-f792-4b00-852d-c054c1a20831');
      console.log('But that user has user_id: null, which might be the issue.');
    }

  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

// Run the check
checkCurrentUser();
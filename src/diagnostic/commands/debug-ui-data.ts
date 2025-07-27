#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

// Get Supabase client
function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  
  if (!url || !key) {
    throw new Error('Supabase credentials not configured');
  }
  
  return createClient(url, key);
}

/**
 * Debug UI data sources for subscription information
 */
async function debugUIData() {
  const supabase = getSupabaseClient();
  
  console.log('🔍 Debugging UI Subscription Data Sources');
  console.log('=========================================\n');

  try {
    // 1. Check user_credits table (primary source)
    console.log('📊 1. USER_CREDITS TABLE:');
    console.log('------------------------');
    const { data: userCredits, error: creditsError } = await supabase
      .from('user_credits')
      .select('*')
      .order('updated_at', { ascending: false });

    if (creditsError) {
      console.error('Error fetching user_credits:', creditsError);
    } else if (!userCredits || userCredits.length === 0) {
      console.log('❌ No records found in user_credits table\n');
    } else {
      console.log(`Found ${userCredits.length} records:\n`);
      
      userCredits.forEach((record, index) => {
        console.log(`Record #${index + 1}:`);
        console.log(`  - User ID: ${record.user_id}`);
        console.log(`  - Subscription Status: ${record.subscription_status || 'null'}`);
        console.log(`  - Subscription Tier: ${record.subscription_tier || 'null'}`);
        console.log(`  - Subscription ID: ${record.subscription_id || 'null'}`);
        console.log(`  - Customer ID: ${record.customer_id || 'null'}`);
        console.log(`  - Expires At: ${record.subscription_expires_at || 'null'}`);
        console.log(`  - Credits: ${record.credits}`);
        console.log(`  - Daily Requests: ${record.daily_requests}`);
        console.log(`  - Last Update: ${record.updated_at}`);
        
        // Check for "cancelling at period end" condition
        if (record.subscription_status === 'cancelled' && record.subscription_expires_at) {
          const expiresAt = new Date(record.subscription_expires_at);
          const now = new Date();
          if (expiresAt > now) {
            console.log(`  ⚠️  SHOWS AS "Cancelling at period end" in UI`);
            console.log(`     (Status is 'cancelled' but expires in future)`);
          }
        }
        console.log('');
      });
    }

    // 2. Check for any other tables with subscription data
    console.log('\n📊 2. CHECKING OTHER TABLES:');
    console.log('---------------------------');
    
    // Check users table (if exists)
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .limit(5);
    
    if (!usersError && users) {
      console.log(`✅ Users table exists with ${users.length} records`);
      // Check for subscription-related columns
      if (users.length > 0) {
        const sampleUser = users[0];
        const subscriptionFields = Object.keys(sampleUser).filter(key => 
          key.includes('subscription') || 
          key.includes('billing') || 
          key.includes('plan') ||
          key.includes('tier')
        );
        if (subscriptionFields.length > 0) {
          console.log(`   Found subscription fields: ${subscriptionFields.join(', ')}`);
        } else {
          console.log('   No subscription fields found in users table');
        }
      }
    } else {
      console.log('❌ Users table not found or empty');
    }

    // Check profiles table (if exists)
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('*')
      .limit(5);
    
    if (!profilesError && profiles) {
      console.log(`✅ Profiles table exists with ${profiles.length} records`);
      // Check for subscription-related columns
      if (profiles.length > 0) {
        const sampleProfile = profiles[0];
        const subscriptionFields = Object.keys(sampleProfile).filter(key => 
          key.includes('subscription') || 
          key.includes('billing') || 
          key.includes('plan') ||
          key.includes('tier')
        );
        if (subscriptionFields.length > 0) {
          console.log(`   Found subscription fields: ${subscriptionFields.join(', ')}`);
        }
      }
    } else {
      console.log('❌ Profiles table not found or empty');
    }

    // 3. Show UI logic interpretation
    console.log('\n\n📱 3. UI DISPLAY LOGIC:');
    console.log('----------------------');
    console.log('The billing page shows "Cancelling at period end" when:');
    console.log('  - subscription_status === "cancelled"');
    console.log('  - subscription_expires_at is in the future');
    console.log('');
    console.log('The billing page shows "Doux Pro" when:');
    console.log('  - subscription_tier === "pro"');
    console.log('');

    // 4. Recommendations
    console.log('\n💡 4. RECOMMENDATIONS:');
    console.log('--------------------');
    
    if (userCredits && userCredits.length > 0) {
      const staleCancelled = userCredits.filter(r => 
        r.subscription_status === 'cancelled' && 
        r.subscription_id &&
        r.subscription_expires_at
      );
      
      if (staleCancelled.length > 0) {
        console.log(`⚠️  Found ${staleCancelled.length} records showing as "cancelled"`);
        console.log('   These need to be verified against Lemon Squeezy.');
        console.log('   Run: npm run sync:subscription to update their status');
      }

      const proUsers = userCredits.filter(r => r.subscription_tier === 'pro');
      if (proUsers.length > 0) {
        console.log(`\n⚠️  Found ${proUsers.length} users with "pro" tier`);
        console.log('   If these should be free tier, update with:');
        proUsers.forEach(user => {
          console.log(`   UPDATE user_credits SET subscription_tier = 'free',`);
          console.log(`     subscription_status = null, subscription_id = null`);
          console.log(`     WHERE user_id = '${user.user_id}';`);
        });
      }
    }

    // 5. Show sync endpoint
    console.log('\n\n🔄 5. SYNC ENDPOINT:');
    console.log('-------------------');
    console.log('To sync a specific user\'s subscription status:');
    console.log('');
    console.log('curl -X POST https://your-app.com/api/subscription/sync \\');
    console.log('  -H "Content-Type: application/json" \\');
    console.log('  -H "Cookie: your-session-cookie" \\');
    console.log('  -d \'{"subscriptionId": "the-subscription-id"}\'');

  } catch (error) {
    console.error('\n❌ Error during debug:', error);
  }
}

// Run the debug
debugUIData().catch(console.error);
#!/usr/bin/env node

/**
 * Script to apply the security migration to your local database
 * Run with: node scripts/apply-security-migration.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables');
  console.error('Please ensure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_KEY are set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function applyMigration() {
  console.log('🔐 Applying Payment Security Migration...\n');
  
  try {
    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'sql', 'upgrade-tokens-migration.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Migration file loaded successfully');
    console.log('🔄 Executing migration...\n');
    
    // Execute the migration
    const { error } = await supabase.rpc('exec_sql', { sql: migrationSQL });
    
    if (error) {
      // If exec_sql doesn't exist, provide manual instructions
      if (error.message.includes('function') || error.message.includes('does not exist')) {
        console.log('⚠️  Automatic migration not available.');
        console.log('\n📋 Please run the migration manually:');
        console.log('1. Open Supabase Dashboard: ' + supabaseUrl);
        console.log('2. Go to SQL Editor');
        console.log('3. Copy and paste the contents of: sql/upgrade-tokens-migration.sql');
        console.log('4. Run the migration\n');
        
        console.log('The migration will:');
        console.log('✅ Create upgrade_tokens table for payment verification');
        console.log('✅ Add token generation and verification functions');
        console.log('✅ Implement rate limiting (3 attempts per hour)');
        console.log('✅ Enable Row Level Security');
        
        return;
      }
      
      throw error;
    }
    
    console.log('✅ Migration applied successfully!\n');
    
    // Verify the migration
    console.log('🔍 Verifying migration...');
    
    // Check if tables exist
    const { data: tables, error: tablesError } = await supabase
      .from('upgrade_tokens')
      .select('count')
      .limit(1);
    
    if (!tablesError) {
      console.log('✅ upgrade_tokens table created');
    }
    
    const { data: rateLimits, error: rateLimitsError } = await supabase
      .from('upgrade_rate_limits')
      .select('count')
      .limit(1);
    
    if (!rateLimitsError) {
      console.log('✅ upgrade_rate_limits table created');
    }
    
    console.log('\n🎉 Security migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('1. Test the payment flow with a test card');
    console.log('2. Verify tokens are generated on checkout');
    console.log('3. Confirm upgrade only works with valid token');
    console.log('4. Try accessing /billing?upgraded=true directly (should fail)');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nPlease apply the migration manually via Supabase SQL Editor');
    process.exit(1);
  }
}

// Run the migration
applyMigration();
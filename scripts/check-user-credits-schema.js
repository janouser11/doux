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

async function checkSchema() {
  console.log('📊 Checking user_credits table schema...\n');

  try {
    // Query to get column information
    const { data, error } = await supabase.rpc('get_table_columns', {
      table_name: 'user_credits'
    }).single();

    if (error) {
      // Try a different approach - just fetch one row to see the structure
      console.log('RPC failed, trying direct query...\n');
      
      const { data: row, error: fetchError } = await supabase
        .from('user_credits')
        .select('*')
        .limit(1)
        .single();

      if (fetchError) {
        console.error('Error fetching row:', fetchError);
      } else {
        console.log('Sample row structure:');
        console.log(JSON.stringify(row, null, 2));
        console.log('\nAvailable columns:');
        Object.keys(row).forEach(key => {
          console.log(`  - ${key}: ${typeof row[key]} (value: ${row[key]})`);
        });
      }
    } else {
      console.log('Table columns:', data);
    }

  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

// Run the check
checkSchema();
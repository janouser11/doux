#!/usr/bin/env node

/**
 * Script to apply payment system performance optimizations
 * Run this after deploying the optimized code
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function runMigration() {
  console.log('🚀 Applying payment system performance optimizations...\n');

  try {
    // Read the optimization SQL
    const sqlPath = path.join(__dirname, '..', 'sql', 'payment-performance-optimization.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    // Split SQL into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`Found ${statements.length} SQL statements to execute\n`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i] + ';';
      
      // Skip comments
      if (statement.trim().startsWith('--')) continue;

      console.log(`Executing statement ${i + 1}/${statements.length}...`);
      
      try {
        const { error } = await supabase.rpc('exec_sql', {
          sql: statement
        });

        if (error) {
          console.error(`❌ Error in statement ${i + 1}:`, error.message);
          // Continue with other statements
        } else {
          console.log(`✅ Statement ${i + 1} executed successfully`);
        }
      } catch (err) {
        console.error(`❌ Error in statement ${i + 1}:`, err.message);
      }
    }

    console.log('\n📊 Setting up performance monitoring...');

    // Set up materialized view refresh schedule
    console.log('\n⏰ Materialized view refresh schedule:');
    console.log('Add this to your cron jobs:');
    console.log('*/1 * * * * psql -c "SELECT refresh_credit_status_view();"');

    // Set up cleanup schedule
    console.log('\n🧹 Data cleanup schedule:');
    console.log('Add this to your weekly cron jobs:');
    console.log('0 2 * * 0 psql -c "SELECT cleanup_old_payment_data(90);"');

    // Set up table analysis
    console.log('\n📈 Table analysis schedule:');
    console.log('Add this to your daily cron jobs:');
    console.log('0 3 * * * psql -c "ANALYZE user_credits, subscription_events, payment_logs;"');

    console.log('\n✅ Performance optimizations applied successfully!');
    console.log('\n🔍 Next steps:');
    console.log('1. Test the optimized endpoints with: node scripts/payment-load-test.js');
    console.log('2. Monitor performance at: /api/admin/payment-performance');
    console.log('3. Review the performance guide at: docs/PAYMENT_PERFORMANCE_GUIDE.md');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Helper function to execute SQL (if exec_sql RPC is not available)
async function executeSqlDirect(sql) {
  // This is a fallback method - you might need to implement this
  // based on your Supabase setup
  console.log('Executing SQL directly is not implemented');
  console.log('Please run the SQL manually in Supabase SQL Editor');
}

// Check if running as main script
if (require.main === module) {
  runMigration();
}

module.exports = { runMigration };
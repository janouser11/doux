#!/usr/bin/env node

import { cleanupSingleSubscription } from '../services/cleanup';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  const subscriptionId = process.argv[2];
  
  if (!subscriptionId) {
    console.error('❌ Error: Please provide a subscription ID');
    console.error('Usage: npm run cleanup:single <subscription_id>');
    process.exit(1);
  }

  console.log(`🧹 Cleaning up subscription: ${subscriptionId}`);
  console.log('📍 Environment:', process.env.NODE_ENV || 'development');
  console.log('');

  try {
    const report = await cleanupSingleSubscription(subscriptionId);
    
    // Pretty print the report
    console.log('\n📊 Cleanup Report');
    console.log('================');
    console.log(JSON.stringify(report, null, 2));
    
    console.log(`\n✅ Successfully deleted orphaned subscription: ${subscriptionId}`);
    console.log(`📁 Backup saved: ${report.summary.backup_created}`);

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Cleanup failed:', error);
    process.exit(1);
  }
}

main().catch(console.error);
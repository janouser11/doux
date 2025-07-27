#!/usr/bin/env node

import { auditSubscriptions } from '../services/cleanup';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  console.log('🔍 Starting subscription audit...');
  console.log('📍 Environment:', process.env.NODE_ENV || 'development');
  console.log('');

  try {
    const report = await auditSubscriptions();
    
    // Pretty print the report
    console.log('\n📊 Audit Report');
    console.log('==============');
    console.log(JSON.stringify(report, null, 2));
    
    // Summary
    console.log('\n📈 Summary:');
    console.log(`  - Local subscriptions: ${report.local_subscriptions}`);
    console.log(`  - Remote subscriptions: ${report.remote_subscriptions}`);
    console.log(`  - Synced: ${report.status_breakdown.synced}`);
    console.log(`  - Orphaned: ${report.status_breakdown.orphaned}`);
    console.log(`  - Format mismatches: ${report.status_breakdown.format_mismatches}`);

    // List orphaned records
    if (report.orphaned_details.length > 0) {
      console.log('\n⚠️  Orphaned Records:');
      report.orphaned_details.forEach(record => {
        console.log(`  - ${record.id} (${record.reason})`);
      });
    }

    // Recommendations
    if (report.recommendations.length > 0) {
      console.log('\n💡 Recommendations:');
      report.recommendations.forEach(rec => {
        console.log(`  - ${rec}`);
      });
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Audit failed:', error);
    process.exit(1);
  }
}

main().catch(console.error);
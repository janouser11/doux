#!/usr/bin/env node

import { cleanupAllOrphaned } from '../services/cleanup';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  console.log('🧹 Starting orphaned subscription cleanup...');
  console.log('📍 Environment:', process.env.NODE_ENV || 'development');
  console.log('');

  try {
    const report = await cleanupAllOrphaned();

    // Pretty print the report
    console.log('\n📊 Cleanup Report');
    console.log('================');
    console.log(JSON.stringify(report, null, 2));

    if (report.summary.orphaned_removed > 0) {
      console.log(
        `\n✅ Successfully cleaned up ${report.summary.orphaned_removed} orphaned records`
      );
      console.log(`📁 Backup saved: ${report.summary.backup_created}`);
    } else {
      console.log('\n✅ No orphaned records to clean up');
    }

    if (report.summary.errors?.length) {
      console.log('\n⚠️  Some errors occurred:');
      report.summary.errors.forEach((err) => console.log(`  - ${err}`));
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Cleanup failed:', error);
    process.exit(1);
  }
}

main().catch(console.error);

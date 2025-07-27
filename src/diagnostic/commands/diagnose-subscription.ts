#!/usr/bin/env node

import { generateDiagnosticReport } from '../services/diagnostic';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  // Get subscription ID from command line arguments
  const subscriptionId = process.argv[2];

  if (!subscriptionId) {
    console.error('❌ Error: Please provide a subscription ID');
    console.error('Usage: npm run diagnose:subscription <subscription_id>');
    process.exit(1);
  }

  // Validate environment variables
  const requiredEnvVars = [
    'LEMONSQUEEZY_API_KEY',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_KEY',
  ];
  const missingVars = requiredEnvVars.filter((v) => !process.env[v]);

  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:');
    missingVars.forEach((v) => console.error(`  - ${v}`));
    console.error('\nPlease ensure these are set in your .env.local file');
    process.exit(1);
  }

  console.log(`🔍 Diagnosing subscription: ${subscriptionId}`);
  console.log(`📍 Store ID: ${process.env.LEMONSQUEEZY_STORE_ID || '195464'}`);
  console.log(`🔑 API Key: ${process.env.LEMONSQUEEZY_API_KEY?.substring(0, 10)}...`);
  console.log('');

  try {
    const startTime = Date.now();
    const report = await generateDiagnosticReport(subscriptionId);
    const elapsed = Date.now() - startTime;

    // Pretty print the report
    console.log('📊 Diagnostic Report');
    console.log('===================');
    console.log(JSON.stringify(report, null, 2));
    console.log('');
    console.log(`⏱️  Completed in ${elapsed}ms`);

    // Exit with appropriate code
    if (report.status === 'ERROR') {
      process.exit(1);
    } else if (report.status === 'NOT_FOUND') {
      console.log('\n⚠️  Subscription not found in Lemon Squeezy');
      console.log('📝 Recommended actions:');
      report.recommendedActions.forEach((action, i) => {
        console.log(`   ${i + 1}. ${action}`);
      });
      process.exit(0);
    } else {
      console.log('\n✅ Subscription found!');
      process.exit(0);
    }
  } catch (error) {
    console.error('❌ Diagnostic failed:', error);
    process.exit(1);
  }
}

// Run the diagnostic
main().catch(console.error);

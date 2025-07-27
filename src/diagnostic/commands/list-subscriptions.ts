#!/usr/bin/env node

import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const LEMON_SQUEEZY_API_BASE = 'https://api.lemonsqueezy.com/v1';

async function listAllSubscriptions() {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  const storeId = process.env.LEMONSQUEEZY_STORE_ID || '195464';

  if (!apiKey) {
    console.error('❌ LEMONSQUEEZY_API_KEY not configured');
    process.exit(1);
  }

  console.log(`📋 Listing all subscriptions in store ${storeId}`);
  console.log(`🔑 API Key: ${apiKey.substring(0, 10)}...`);
  console.log('');

  try {
    let page = 1;
    let hasMore = true;
    let totalSubscriptions = 0;
    const subscriptions: any[] = [];

    while (hasMore) {
      const url = `${LEMON_SQUEEZY_API_BASE}/subscriptions?filter[store_id]=${storeId}&page[number]=${page}&page[size]=100`;

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
        },
      });

      if (!response.ok) {
        console.error(
          `❌ Failed to fetch subscriptions: ${response.status} ${response.statusText}`
        );
        process.exit(1);
      }

      const data = await response.json();

      if (data.data && data.data.length > 0) {
        subscriptions.push(...data.data);
        totalSubscriptions += data.data.length;
      }

      // Check if there are more pages
      hasMore = data.meta?.page?.lastPage > page;
      page++;
    }

    console.log(`📊 Found ${totalSubscriptions} subscriptions`);
    console.log('');

    if (subscriptions.length === 0) {
      console.log('No subscriptions found in this store.');
    } else {
      // Group by status
      const byStatus: Record<string, any[]> = {};
      subscriptions.forEach((sub) => {
        const status = sub.attributes?.status || 'unknown';
        if (!byStatus[status]) byStatus[status] = [];
        byStatus[status].push(sub);
      });

      // Display subscriptions by status
      Object.entries(byStatus).forEach(([status, subs]) => {
        console.log(`\n${status.toUpperCase()} (${subs.length}):`);
        console.log('='.repeat(50));

        subs.forEach((sub) => {
          console.log(`  ID: ${sub.id}`);
          console.log(`  Customer: ${sub.attributes?.user_email || 'N/A'}`);
          console.log(`  Product: ${sub.attributes?.product_name || 'N/A'}`);
          console.log(`  Created: ${new Date(sub.attributes?.created_at).toLocaleDateString()}`);
          if (sub.attributes?.cancelled) {
            console.log(`  Cancelled: Yes`);
            console.log(
              `  Ends at: ${sub.attributes?.ends_at ? new Date(sub.attributes.ends_at).toLocaleDateString() : 'N/A'}`
            );
          }
          console.log('  ---');
        });
      });
    }

    // Look for our specific subscription
    const targetId = 'sub_test_1753290172373_ru57h';
    const found = subscriptions.find((s) => s.id === targetId);

    console.log('\n🔍 Searching for target subscription:', targetId);
    if (found) {
      console.log('✅ FOUND! Status:', found.attributes?.status);
    } else {
      console.log('❌ NOT FOUND in this store');
    }
  } catch (error) {
    console.error('❌ Error listing subscriptions:', error);
    process.exit(1);
  }
}

// Run the command
listAllSubscriptions().catch(console.error);

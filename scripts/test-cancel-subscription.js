#!/usr/bin/env node

/**
 * Tests subscription cancellation via Lemon Squeezy API
 */

require('dotenv').config({ path: '.env.local' });

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

async function testCancelSubscription() {
  console.log('🧪 Testing Lemon Squeezy subscription cancellation...\n');
  
  // The test subscription ID from our database
  const testSubscriptionId = 'sub_test_1753290172373_ru57h';
  
  console.log(`Attempting to cancel subscription: ${testSubscriptionId}`);
  console.log('API Key exists:', !!process.env.LEMONSQUEEZY_API_KEY);
  console.log('API Key preview:', process.env.LEMONSQUEEZY_API_KEY ? 
    process.env.LEMONSQUEEZY_API_KEY.substring(0, 20) + '...' : 'not set');
  
  try {
    // First, let's check if any real subscriptions exist
    console.log('\n1. Checking for existing subscriptions...');
    const listResponse = await fetch(`${LEMONSQUEEZY_API_URL}/subscriptions`, {
      headers: {
        'Accept': 'application/vnd.api+json',
        'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
    });

    if (!listResponse.ok) {
      const error = await listResponse.text();
      console.error('Failed to list subscriptions:', error);
      return;
    }

    const listData = await listResponse.json();
    console.log(`Found ${listData.data?.length || 0} subscriptions`);
    
    if (listData.data?.length > 0) {
      console.log('\nActive subscriptions:');
      listData.data.forEach(sub => {
        console.log(`- ID: ${sub.id}`);
        console.log(`  Status: ${sub.attributes.status}`);
        console.log(`  Test Mode: ${sub.attributes.test_mode}`);
        console.log(`  Email: ${sub.attributes.user_email}`);
        console.log('');
      });
    }

    // Try to cancel our test subscription
    console.log('\n2. Attempting to cancel test subscription...');
    const cancelUrl = `${LEMONSQUEEZY_API_URL}/subscriptions/${testSubscriptionId}`;
    
    const response = await fetch(cancelUrl, {
      method: 'DELETE',
      headers: {
        'Accept': 'application/vnd.api+json',
        'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        'Content-Type': 'application/vnd.api+json',
      },
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response status text: ${response.statusText}`);
    
    const responseText = await response.text();
    console.log('Response body:', responseText);

    if (response.ok) {
      console.log('\n✅ Subscription cancelled successfully!');
    } else if (response.status === 404) {
      console.log('\n❌ Subscription not found (404) - this is expected for our test ID');
      console.log('This means the cancellation logic will handle it as a test subscription.');
    } else {
      console.log('\n❌ Failed to cancel subscription');
    }

  } catch (error) {
    console.error('\nError:', error);
  }
}

testCancelSubscription();
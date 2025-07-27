#!/usr/bin/env node

/**
 * Test script for credit-based billing integration
 * This tests the order verification flow without webhooks
 */

const fetch = require('node-fetch');

const API_BASE = process.env.API_BASE || 'http://localhost:3000/api';

async function testBillingFlow() {
  console.log('🧪 Testing Credit-Based Billing Integration\n');

  try {
    // 1. Check current billing status
    console.log('1️⃣ Checking current billing status...');
    const statusResponse = await fetch(`${API_BASE}/billing/status`);
    const status = await statusResponse.json();
    
    console.log('Current status:', {
      plan: status.status,
      dailyLimit: status.dailyLimit,
      creditsUsed: status.creditsUsed,
      creditsRemaining: status.creditsRemaining
    });

    // 2. Create checkout session
    if (status.status === 'free') {
      console.log('\n2️⃣ Creating checkout session...');
      const checkoutResponse = await fetch(`${API_BASE}/billing/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      if (checkoutResponse.ok) {
        const checkout = await checkoutResponse.json();
        console.log('✅ Checkout created successfully!');
        console.log('Checkout URL:', checkout.checkoutUrl);
        console.log('\n⚠️  Please complete the checkout in your browser.');
        console.log('After payment, you\'ll be redirected to /billing/success?order_id={order_id}');
        console.log('The order will be automatically verified.');
      } else {
        const error = await checkoutResponse.json();
        console.error('❌ Checkout creation failed:', error);
      }
    } else {
      console.log('\n✅ User already has a Pro subscription');
    }

    // 3. Test order verification (with a dummy order_id)
    console.log('\n3️⃣ Testing order verification endpoint...');
    const verifyResponse = await fetch(`${API_BASE}/subscription/verify-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: 'test-order-123' })
    });

    if (verifyResponse.ok) {
      const result = await verifyResponse.json();
      console.log('Order verification response:', result);
    } else {
      const error = await verifyResponse.json();
      console.log('Expected error for test order:', error.error);
    }

    // 4. Check credit limits
    console.log('\n4️⃣ Testing credit check endpoint...');
    const creditResponse = await fetch(`${API_BASE}/subscription/status`);
    if (creditResponse.ok) {
      const credits = await creditResponse.json();
      console.log('Credit status:', {
        canUseAI: credits.can_use_ai,
        used: credits.credits_used,
        limit: credits.daily_limit,
        remaining: credits.remaining
      });
    }

    console.log('\n✅ Billing integration test completed!');
    console.log('\nNext steps:');
    console.log('1. Complete a real checkout flow');
    console.log('2. Check that order verification activates Pro status');
    console.log('3. Verify daily limit increases to 100 operations');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testBillingFlow();
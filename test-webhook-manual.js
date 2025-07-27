#!/usr/bin/env node

const crypto = require('crypto');
const http = require('http');

// Configuration
const secret = '84fdae2fc2da0e6c5c64a4aaf61e821dee0';
const port = 3000;
const host = 'localhost';

// Test payload - simulating an order creation
const payload = {
  meta: {
    event_name: 'order_created',
    custom_data: {
      user_id: 'single-user'  // For single-user mode
    }
  },
  data: {
    id: 'test_order_' + Date.now(),
    type: 'orders',
    attributes: {
      store_id: 195464,
      customer_id: 12345,
      identifier: 'TEST-' + Date.now(),
      order_number: 1001,
      user_name: 'Test User',
      user_email: 'test@example.com',
      currency: 'USD',
      currency_rate: '1.0000',
      status: 'paid',
      status_formatted: 'Paid',
      total: 999,
      total_formatted: '$9.99',
      subtotal: 999,
      subtotal_formatted: '$9.99',
      first_order_item: {
        id: 'item_1',
        order_id: 'order_1',
        product_id: 562383,
        variant_id: 874614,
        product_name: 'Doux Pro',
        variant_name: 'Monthly',
        price: 999
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  }
};

// Convert payload to string
const payloadString = JSON.stringify(payload);

// Generate signature
const signature = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');

console.log('🧪 Manual Webhook Test');
console.log('====================');
console.log('Secret:', secret.substring(0, 20) + '...');
console.log('Payload:', payloadString.substring(0, 100) + '...');
console.log('Signature:', signature);
console.log('');

// Make the request
const options = {
  hostname: host,
  port: port,
  path: '/api/webhooks/lemonsqueezy',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payloadString),
    'X-Signature': signature
  }
};

console.log('Sending webhook to:', `http://${host}:${port}${options.path}`);
console.log('');

const req = http.request(options, (res) => {
  console.log(`Response Status: ${res.statusCode}`);
  console.log('Response Headers:', res.headers);
  
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('Response Body:', data);
    
    if (res.statusCode === 200) {
      console.log('\n✅ Webhook processed successfully!');
      console.log('\nNext steps:');
      console.log('1. Check your terminal for webhook logs');
      console.log('2. Check the database to see if user was upgraded');
      console.log('3. Refresh the billing page - it should show "Pro Plan"');
    } else {
      console.log('\n❌ Webhook failed!');
      console.log('Check the terminal logs for error details');
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Request failed:', error.message);
  console.log('\nMake sure:');
  console.log('1. Your dev server is running (npm run dev)');
  console.log('2. The server is on port 3000');
});

// Send the request
req.write(payloadString);
req.end();

// Also generate curl command for easy testing
console.log('\n📋 Alternative: Use this curl command:');
console.log('');
console.log(`curl -X POST http://localhost:3000/api/webhooks/lemonsqueezy \\`);
console.log(`  -H "Content-Type: application/json" \\`);
console.log(`  -H "X-Signature: ${signature}" \\`);
console.log(`  -d '${payloadString}'`);
console.log('');
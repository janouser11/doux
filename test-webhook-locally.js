const crypto = require('crypto');
const http = require('http');

// Helper function to make HTTP requests
const makeRequest = (options, body) => {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          data: data ? JSON.parse(data) : null
        });
      });
    });
    
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
};

// Test webhook endpoint locally
const testWebhook = async () => {
  const secret = '84fdae2fc2da0e6c5c64a4aaf61e821dee0';
  
  // Test 1: Invalid signature (should return 401)
  console.log('Test 1: Invalid signature...');
  try {
    const testData = JSON.stringify({ test: 'data' });
    const response1 = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/webhooks/lemonsqueezy',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(testData),
        'X-Signature': 'invalid-signature'
      }
    }, testData);
    
    console.log('Response status:', response1.status);
    console.log('Expected: 401');
    console.log('Result:', response1.status === 401 ? '✅ PASS' : '❌ FAIL');
  } catch (error) {
    console.error('Error:', error.message);
  }
  
  console.log('\n---\n');
  
  // Test 2: Valid signature (should return 200)
  console.log('Test 2: Valid signature...');
  const payload = JSON.stringify({
    meta: {
      event_name: 'order_created',
      custom_data: { user_id: 'single-user' } // Use 'single-user' for single-user mode
    },
    data: {
      id: 'test-order-123',
      attributes: {
        status: 'paid',
        customer_id: 12345
      }
    }
  });
  
  // Create valid signature
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payload);
  const signature = hmac.digest('hex');
  
  try {
    const response2 = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/webhooks/lemonsqueezy',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Signature': signature
      }
    }, payload);
    
    console.log('Response status:', response2.status);
    console.log('Expected: 200');
    console.log('Result:', response2.status === 200 ? '✅ PASS' : '❌ FAIL');
    console.log('Response data:', response2.data);
  } catch (error) {
    console.error('Error:', error.message);
  }
  
  console.log('\n---\n');
  
  // Test 3: Missing signature (should return 401)
  console.log('Test 3: Missing signature...');
  try {
    const testData = JSON.stringify({ test: 'data' });
    const response3 = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/webhooks/lemonsqueezy',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(testData)
        // No X-Signature header
      }
    }, testData);
    
    console.log('Response status:', response3.status);
    console.log('Expected: 401');
    console.log('Result:', response3.status === 401 ? '✅ PASS' : '❌ FAIL');
  } catch (error) {
    console.error('Error:', error.message);
  }
};

// Run tests
console.log('🧪 Testing Lemon Squeezy Webhook Endpoint\n');
console.log('Make sure the app is running: npm run dev\n');
testWebhook().then(() => {
  console.log('\n✅ Local webhook tests complete!');
}).catch(error => {
  console.error('\n❌ Test failed:', error);
});
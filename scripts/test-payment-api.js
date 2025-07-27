#!/usr/bin/env node

/**
 * Test script to verify payment API endpoints are working
 * Run with: node scripts/test-payment-api.js
 */

const http = require('http');

// Test configuration
const API_BASE = 'http://localhost:3000';
const TEST_ENDPOINTS = [
  {
    name: 'User Credits Status',
    path: '/api/user/credits',
    method: 'GET',
    description: 'Should return current credit status'
  },
  {
    name: 'Subscription Status',
    path: '/api/subscription/status',
    method: 'GET',
    description: 'Should return subscription information'
  },
  {
    name: 'Chat API (Credit Check)',
    path: '/api/chat',
    method: 'POST',
    body: JSON.stringify({
      message: 'test message to check credits',
      conversationId: 'test-conv-' + Date.now()
    }),
    headers: {
      'Content-Type': 'application/json'
    },
    description: 'Should check credits before processing'
  }
];

// Helper function to make HTTP requests
function makeRequest(endpoint) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + endpoint.path);
    const options = {
      method: endpoint.method,
      headers: {
        'Cookie': 'session=your-session-cookie-here', // You'll need to get this from browser
        ...endpoint.headers
      }
    };

    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          endpoint: endpoint
        });
      });
    });

    req.on('error', reject);
    
    if (endpoint.body) {
      req.write(endpoint.body);
    }
    
    req.end();
  });
}

// Run tests
async function runTests() {
  console.log('🧪 Testing Payment API Endpoints\n');
  console.log('Note: Make sure you have a valid session cookie from your browser.');
  console.log('You can get it from: DevTools > Application > Cookies > session\n');
  
  for (const endpoint of TEST_ENDPOINTS) {
    console.log(`\n📍 Testing: ${endpoint.name}`);
    console.log(`   ${endpoint.method} ${endpoint.path}`);
    console.log(`   Expected: ${endpoint.description}`);
    
    try {
      const result = await makeRequest(endpoint);
      console.log(`   Status: ${result.status}`);
      
      if (result.status === 200 || result.status === 201) {
        console.log('   ✅ Success!');
        const data = JSON.parse(result.body);
        console.log('   Response:', JSON.stringify(data, null, 2));
      } else {
        console.log('   ❌ Failed');
        console.log('   Response:', result.body);
      }
    } catch (error) {
      console.log('   ❌ Error:', error.message);
    }
  }
  
  console.log('\n\n📊 Summary:');
  console.log('If you see 401 errors, you need to add a valid session cookie.');
  console.log('If you see 200/201 responses, the payment system is working!');
  console.log('\nTo test with a session:');
  console.log('1. Log into your app in the browser');
  console.log('2. Open DevTools > Application > Cookies');
  console.log('3. Copy the "session" cookie value');
  console.log('4. Update the Cookie header in this script');
}

// Manual test instructions
console.log(`
Manual Testing Instructions:
===========================

1. Test in Browser (easiest):
   - Log into your app at http://localhost:3000
   - Open these URLs in new tabs:
     • http://localhost:3000/api/user/credits
     • http://localhost:3000/api/subscription/status
   
2. Test with curl:
   # Get your session cookie from browser first
   curl -H "Cookie: session=YOUR_SESSION_COOKIE" \\
        http://localhost:3000/api/user/credits

3. Expected Responses:
   
   /api/user/credits should return:
   {
     "credits_used": 0,
     "daily_limit": 10,
     "subscription_tier": "free",
     "reset_at": "2025-07-24T00:00:00.000Z",
     "can_use_ai": true,
     "remaining": 10
   }
   
   /api/subscription/status should return:
   {
     "subscription": {
       "tier": "free",
       "status": null,
       "daily_limit": 10
     }
   }

Press Ctrl+C to exit
`);

// Keep script running to show instructions
process.stdin.resume();
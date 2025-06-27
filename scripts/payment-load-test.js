/**
 * Payment System Load Testing Script
 * Tests the performance of credit checking and webhook processing
 * 
 * Usage: node scripts/payment-load-test.js [endpoint-url] [auth-token]
 */

const https = require('https');
const http = require('http');

// Configuration
const config = {
  baseUrl: process.argv[2] || 'http://localhost:3000',
  authToken: process.argv[3] || 'test-token',
  scenarios: {
    creditCheck: {
      enabled: true,
      rps: 100, // Requests per second
      duration: 30, // Seconds
      endpoint: '/api/user/credits',
    },
    webhookProcessing: {
      enabled: true,
      rps: 10,
      duration: 30,
      endpoint: '/api/webhooks/lemonsqueezy',
    },
  },
};

// Metrics collection
const metrics = {
  creditCheck: {
    requests: 0,
    successes: 0,
    failures: 0,
    durations: [],
    cacheHits: 0,
  },
  webhookProcessing: {
    requests: 0,
    successes: 0,
    failures: 0,
    durations: [],
    duplicates: 0,
  },
};

// Helper to make HTTP requests
function makeRequest(endpoint, method = 'GET', body = null, webhookSignature = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(endpoint, config.baseUrl);
    const isHttps = url.protocol === 'https:';
    const lib = isHttps ? https : http;

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: `session=${config.authToken}`,
      },
    };

    if (webhookSignature) {
      options.headers['x-signature'] = webhookSignature;
    }

    if (body) {
      options.headers['Content-Length'] = Buffer.byteLength(body);
    }

    const startTime = Date.now();
    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        const duration = Date.now() - startTime;
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed, duration });
        } catch {
          resolve({ status: res.statusCode, data, duration });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// Generate mock webhook payload
function generateWebhookPayload(index) {
  return JSON.stringify({
    meta: {
      event_name: 'subscription_payment_success',
      webhook_id: `webhook_${Date.now()}_${index}`,
      test_mode: true,
    },
    data: {
      type: 'subscriptions',
      id: `sub_${Date.now()}_${index}`,
      attributes: {
        store_id: 1,
        customer_id: 12345,
        order_id: 67890,
        product_id: 1,
        variant_id: 1,
        product_name: 'Doux Pro',
        variant_name: 'Monthly',
        user_email: 'test@example.com',
        user_name: 'Test User',
        status: 'active',
        status_formatted: 'Active',
        card_brand: 'visa',
        card_last_four: '4242',
        pause: null,
        cancelled: false,
        trial_ends_at: null,
        billing_anchor: 1,
        first_subscription_item: {
          id: 1,
          subscription_id: 1,
          price_id: 1,
          quantity: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        urls: {
          update_payment_method: 'https://example.com/update',
          customer_portal: 'https://example.com/portal',
        },
        renews_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        ends_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        test_mode: true,
      },
    },
  });
}

// Simple webhook signature for testing
function generateWebhookSignature(payload) {
  const crypto = require('crypto');
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET || 'test-secret';
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

// Test credit check endpoint
async function testCreditCheck() {
  const scenario = config.scenarios.creditCheck;
  if (!scenario.enabled) return;

  console.log('Starting credit check load test...');
  const interval = 1000 / scenario.rps;
  let requestCount = 0;

  const intervalId = setInterval(async () => {
    try {
      const result = await makeRequest(scenario.endpoint);
      metrics.creditCheck.requests++;
      metrics.creditCheck.durations.push(result.duration);

      if (result.status === 200) {
        metrics.creditCheck.successes++;
        if (result.data.cached) {
          metrics.creditCheck.cacheHits++;
        }
      } else {
        metrics.creditCheck.failures++;
      }

      requestCount++;
    } catch (error) {
      metrics.creditCheck.failures++;
      console.error('Credit check error:', error.message);
    }
  }, interval);

  setTimeout(() => {
    clearInterval(intervalId);
    console.log('Credit check test completed');
  }, scenario.duration * 1000);
}

// Test webhook processing
async function testWebhookProcessing() {
  const scenario = config.scenarios.webhookProcessing;
  if (!scenario.enabled) return;

  console.log('Starting webhook processing load test...');
  const interval = 1000 / scenario.rps;
  let requestCount = 0;

  const intervalId = setInterval(async () => {
    try {
      const payload = generateWebhookPayload(requestCount);
      const signature = generateWebhookSignature(payload);
      
      const result = await makeRequest(
        scenario.endpoint,
        'POST',
        payload,
        signature
      );
      
      metrics.webhookProcessing.requests++;
      metrics.webhookProcessing.durations.push(result.duration);

      if (result.status === 200) {
        metrics.webhookProcessing.successes++;
        if (result.data.duplicate) {
          metrics.webhookProcessing.duplicates++;
        }
      } else {
        metrics.webhookProcessing.failures++;
      }

      requestCount++;
    } catch (error) {
      metrics.webhookProcessing.failures++;
      console.error('Webhook error:', error.message);
    }
  }, interval);

  setTimeout(() => {
    clearInterval(intervalId);
    console.log('Webhook test completed');
  }, scenario.duration * 1000);
}

// Calculate statistics
function calculateStats(durations) {
  if (durations.length === 0) return {};
  
  const sorted = [...durations].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: Math.round(sum / sorted.length),
    p50: sorted[Math.floor(sorted.length * 0.5)],
    p95: sorted[Math.floor(sorted.length * 0.95)],
    p99: sorted[Math.floor(sorted.length * 0.99)],
  };
}

// Print results
function printResults() {
  console.log('\n=== Load Test Results ===\n');

  if (config.scenarios.creditCheck.enabled) {
    const stats = calculateStats(metrics.creditCheck.durations);
    const cacheHitRate = (metrics.creditCheck.cacheHits / metrics.creditCheck.successes) * 100;
    
    console.log('Credit Check Performance:');
    console.log(`  Total requests: ${metrics.creditCheck.requests}`);
    console.log(`  Successful: ${metrics.creditCheck.successes}`);
    console.log(`  Failed: ${metrics.creditCheck.failures}`);
    console.log(`  Cache hit rate: ${cacheHitRate.toFixed(1)}%`);
    console.log(`  Response times (ms):`);
    console.log(`    Min: ${stats.min}`);
    console.log(`    Avg: ${stats.avg}`);
    console.log(`    P50: ${stats.p50}`);
    console.log(`    P95: ${stats.p95}`);
    console.log(`    P99: ${stats.p99}`);
    console.log(`    Max: ${stats.max}`);
  }

  if (config.scenarios.webhookProcessing.enabled) {
    const stats = calculateStats(metrics.webhookProcessing.durations);
    const duplicateRate = (metrics.webhookProcessing.duplicates / metrics.webhookProcessing.requests) * 100;
    
    console.log('\nWebhook Processing Performance:');
    console.log(`  Total requests: ${metrics.webhookProcessing.requests}`);
    console.log(`  Successful: ${metrics.webhookProcessing.successes}`);
    console.log(`  Failed: ${metrics.webhookProcessing.failures}`);
    console.log(`  Duplicate rate: ${duplicateRate.toFixed(1)}%`);
    console.log(`  Response times (ms):`);
    console.log(`    Min: ${stats.min}`);
    console.log(`    Avg: ${stats.avg}`);
    console.log(`    P50: ${stats.p50}`);
    console.log(`    P95: ${stats.p95}`);
    console.log(`    P99: ${stats.p99}`);
    console.log(`    Max: ${stats.max}`);
  }
}

// Main execution
async function main() {
  console.log('Payment System Load Test');
  console.log(`Target: ${config.baseUrl}`);
  console.log(`Duration: ${config.scenarios.creditCheck.duration}s\n`);

  // Run tests in parallel
  const tests = [];
  if (config.scenarios.creditCheck.enabled) {
    tests.push(testCreditCheck());
  }
  if (config.scenarios.webhookProcessing.enabled) {
    tests.push(testWebhookProcessing());
  }

  // Wait for all tests to complete
  await new Promise((resolve) => {
    setTimeout(resolve, (Math.max(
      config.scenarios.creditCheck.duration,
      config.scenarios.webhookProcessing.duration
    ) + 1) * 1000);
  });

  // Print results
  printResults();
}

// Run the load test
main().catch(console.error);
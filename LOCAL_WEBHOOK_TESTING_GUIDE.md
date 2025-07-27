# Local Webhook Testing Guide

Complete guide for testing Lemon Squeezy webhooks locally without touching production settings.

## Quick Start

### One-Time Setup (5 minutes)
```bash
# 1. Install dependencies
npm install

# 2. Set up ngrok (interactive)
npm run ngrok:setup

# 3. Set up test data
npm run test:payments:setup
```

### Daily Testing Workflow
```bash
# Terminal 1: Start ngrok
./start-ngrok.sh

# Terminal 2: Start dev server
npm run dev

# Terminal 3: Run tests
npm run test:payments:local
```

## Available Commands

### Core Testing Commands
```bash
# Run complete payment flow test
npm run test:payments:local

# Enhanced webhook tests with database verification
npm run test:webhooks:enhanced

# Quick webhook test (basic)
npm run webhook:test
```

### Simulation Commands
```bash
# Simulate different payment scenarios
npm run webhook:simulate new-purchase    # New customer purchase
npm run webhook:simulate renewal         # Subscription renewal
npm run webhook:simulate cancellation    # Customer cancels
npm run webhook:simulate failed-payment  # Payment failure
```

### Data Management
```bash
# Set up fresh test data
npm run test:payments:setup

# Reset all test data
npm run test:payments:reset

# View current test state
node test/check-payment-state.js
```

### ngrok Management
```bash
# Start ngrok tunnel
npm run ngrok:start

# Re-run setup wizard
npm run ngrok:setup
```

## Test Scenarios Covered

### 1. Security Tests
- ❌ Missing signature → 401 Unauthorized
- ❌ Invalid signature → 401 Unauthorized
- ✅ Valid signature → 200 Success

### 2. Purchase Flow Tests
- ✅ New order created → User upgraded to Pro
- ✅ Subscription created → Subscription ID stored
- ✅ Payment successful → Renewal processed

### 3. Lifecycle Tests
- ✅ Subscription cancelled → User reverted to free
- ✅ Subscription expired → Access removed
- ⚠️ Payment failed → Grace period handling

### 4. Edge Cases
- ✅ Single-user mode (null user_id)
- ✅ Missing custom data → Defaults handled
- ✅ Duplicate webhooks → Idempotent processing

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Local Tests    │────▶│  ngrok Tunnel   │────▶│  Dev Server     │
│                 │     │                 │     │  (localhost)    │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                │                         │
                                ▼                         ▼
                        ┌─────────────────┐     ┌─────────────────┐
                        │ Lemon Squeezy   │     │   Supabase      │
                        │ (Dev Webhook)   │     │   (Test DB)     │
                        └─────────────────┘     └─────────────────┘
```

## File Structure

```
test/
├── fixtures/
│   └── webhook-payloads.js      # Test webhook payloads
├── webhook-test-enhanced.js     # Enhanced test suite
├── simulate-payment-flow.js     # Payment flow simulator
├── setup-local-payment-test.js  # Test data setup
├── reset-payment-test-data.js   # Data cleanup
└── .test-state.json            # State snapshot (generated)

scripts/
└── setup-ngrok.js              # ngrok configuration wizard

Existing files:
├── test-webhook-locally.js     # Basic webhook test
└── test-webhook-curl.sh        # Curl-based test
```

## Troubleshooting

### "App is not running" Error
```bash
# Start the dev server first
npm run dev

# Then run tests in another terminal
npm run test:webhooks:enhanced
```

### ngrok URL Not Working
```bash
# Check ngrok is running
curl http://localhost:4040/api/tunnels

# Restart ngrok
killall ngrok
./start-ngrok.sh
```

### Database State Issues
```bash
# Reset everything
npm run test:payments:reset

# Set up fresh
npm run test:payments:setup
```

### Webhook Secret Mismatch
Ensure `.env.local` has:
```bash
LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0
```

## Advanced Testing

### Custom Test Scenarios
Edit `test/fixtures/webhook-payloads.js` to add new test cases:

```javascript
// Add custom webhook payload
customScenario: {
  meta: {
    event_name: 'your_event',
    custom_data: { user_id: 'test-123' }
  },
  data: {
    // Your test data
  }
}
```

### Database Verification
The enhanced tests automatically verify:
- User credits updated correctly
- Subscription status changed
- Events logged to subscription_events
- Proper tier and limits applied

### Continuous Testing
Run tests in watch mode while developing:
```bash
# Terminal 1: Dev server
npm run dev

# Terminal 2: Watch tests
watch -n 10 npm run test:webhooks
```

## Best Practices

1. **Always use test mode** in Lemon Squeezy
2. **Prefix test data** to avoid conflicts
3. **Clean up regularly** with reset commands
4. **Check logs** in ngrok dashboard (http://localhost:4040)
5. **Verify database state** after each test

## Summary

With this setup, you can:
- ✅ Test complete payment flows locally
- ✅ Verify webhook signature validation
- ✅ Simulate all subscription scenarios
- ✅ Check database state changes
- ✅ Never touch production settings

Run `npm run test:payments:local` and watch the magic happen! 🎉
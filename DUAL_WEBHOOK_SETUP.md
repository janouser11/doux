# Dual Webhook Setup for Local Development

This guide explains how to set up separate webhooks for development and production environments, allowing safe local testing without affecting production.

## Overview

The dual webhook approach uses:
- **Production Webhook**: Points to `https://doux.today/api/webhooks/lemonsqueezy`
- **Development Webhook**: Points to your ngrok tunnel for local testing

## Step 1: Set Up ngrok with Stable Subdomain

### Install ngrok
```bash
# macOS
brew install ngrok

# Or download from https://ngrok.com/download
```

### Configure ngrok Authentication
```bash
ngrok config add-authtoken YOUR_NGROK_AUTH_TOKEN
```

### Start ngrok with Custom Subdomain (Paid Feature)
```bash
# With paid ngrok account for stable subdomain
ngrok http 3000 --subdomain=doux-dev

# Free alternative (dynamic URL)
ngrok http 3000
```

Your webhook URL will be:
- Paid: `https://doux-dev.ngrok.io/api/webhooks/lemonsqueezy`
- Free: `https://[random].ngrok.io/api/webhooks/lemonsqueezy`

## Step 2: Configure Dual Webhooks in Lemon Squeezy

### Create Development Webhook

1. Go to [Lemon Squeezy Dashboard](https://app.lemonsqueezy.com)
2. Navigate to **Settings → Webhooks**
3. Click **"+ New Webhook"**
4. Configure:
   - **Name**: "Development Webhook (Local)"
   - **URL**: Your ngrok URL from Step 1
   - **Signing secret**: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`
   - **Status**: Active
5. Select events:
   - ✅ order_created
   - ✅ subscription_created
   - ✅ subscription_updated
   - ✅ subscription_cancelled
   - ✅ subscription_expired
   - ✅ subscription_payment_success
6. Click **Save**

### Keep Production Webhook

Your existing production webhook remains unchanged:
- **Name**: "Production Webhook"
- **URL**: `https://doux.today/api/webhooks/lemonsqueezy`
- **Signing secret**: Same as development
- **Status**: Active

## Step 3: Environment Configuration

### Local Development (.env.local)
```bash
# Webhook Configuration
LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0

# Optional: Different secret for dev (not recommended)
# LEMONSQUEEZY_WEBHOOK_SECRET_DEV=different-secret-for-dev
```

### Production (Vercel Environment Variables)
```bash
LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0
```

## Step 4: Testing Workflow

### Start Local Development
```bash
# Terminal 1: Start ngrok
npm run ngrok:start

# Terminal 2: Start dev server
npm run dev

# Terminal 3: Run tests
npm run test:payments:local
```

### Test Specific Scenarios
```bash
# Test new purchase flow
node test/simulate-payment-flow.js new-purchase

# Test renewal
node test/simulate-payment-flow.js renewal

# Test cancellation
node test/simulate-payment-flow.js cancellation

# Test failed payment
node test/simulate-payment-flow.js failed-payment
```

### Enhanced Testing
```bash
# Run comprehensive webhook tests
npm run test:webhooks:enhanced

# Quick webhook test
npm run webhook:test
```

## Step 5: Switching Between Environments

### For Local Testing
1. Ensure ngrok is running
2. Development webhook is active in Lemon Squeezy
3. Make test purchases - they'll hit your local server

### For Production Testing
1. Temporarily disable development webhook in LS dashboard
2. Test purchases will only hit production
3. Re-enable development webhook when done

## Best Practices

### 1. Use Test Mode
Always use Lemon Squeezy's test mode for development:
- Test API keys
- Test products
- Test credit cards

### 2. Webhook Management
- **Label clearly**: Name webhooks descriptively
- **Monitor status**: Check webhook logs in LS dashboard
- **Disable when not in use**: Turn off dev webhook when not testing

### 3. Secret Management
- Use the same secret for both environments (simpler)
- Or use different secrets with environment detection:

```javascript
// In webhook handler
const secret = process.env.NODE_ENV === 'development' 
  ? process.env.LEMONSQUEEZY_WEBHOOK_SECRET_DEV 
  : process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
```

### 4. Database Isolation
Use prefixed test data in development:
```javascript
const userIdPrefix = process.env.NODE_ENV === 'development' ? 'dev_' : '';
const userId = `${userIdPrefix}${actualUserId}`;
```

## Troubleshooting

### ngrok Connection Issues
```bash
# Check ngrok status
curl http://localhost:4040/api/tunnels

# Restart ngrok
killall ngrok
npm run ngrok:start
```

### Webhook Not Receiving
1. Check ngrok console at http://localhost:4040
2. Verify webhook URL in LS dashboard
3. Check webhook secret matches
4. Ensure dev server is running

### Database State Issues
```bash
# Reset test data
npm run test:payments:reset

# Check current state
node test/check-payment-state.js
```

## Automated Setup Script

Save time with automated setup:

```bash
# One-time setup
npm run ngrok:setup

# This will:
# 1. Check ngrok installation
# 2. Configure authentication
# 3. Start tunnel
# 4. Display webhook URL to copy
```

## Summary

With dual webhooks configured:
- ✅ Production remains stable and untouched
- ✅ Local development can test full payment flows
- ✅ No manual webhook URL switching needed
- ✅ Both environments can run simultaneously
- ✅ Easy to disable dev webhook when not needed

Remember: Always test in Lemon Squeezy's test mode first!
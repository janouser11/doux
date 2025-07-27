# Lemon Squeezy Webhook Setup Instructions

## Your Tunnel Information
- **Tunnel URL**: `https://rotten-groups-fix.loca.lt`
- **Webhook URL**: `https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy`
- **Webhook Secret**: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`

## Step-by-Step Setup

### 1. Go to Lemon Squeezy Dashboard
1. Log in to [Lemon Squeezy](https://app.lemonsqueezy.com)
2. Navigate to **Settings** → **Webhooks**

### 2. Create or Update Webhook
If you already have a webhook, click on it to edit. Otherwise, click **"+ New Webhook"**

### 3. Configure Webhook Settings

Fill in these EXACT values:

- **Webhook Name**: `Local Development Webhook`
- **URL**: `https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy`
- **Signing Secret**: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`

### 4. Select Events to Listen To

Check ALL of these events:
- ✅ `order_created`
- ✅ `order_refunded` (optional)
- ✅ `subscription_created`
- ✅ `subscription_updated`
- ✅ `subscription_cancelled`
- ✅ `subscription_resumed`
- ✅ `subscription_expired`
- ✅ `subscription_paused`
- ✅ `subscription_unpaused`
- ✅ `subscription_payment_success`
- ✅ `subscription_payment_failed`
- ✅ `subscription_payment_recovered`

### 5. Save and Enable
1. Click **"Save Webhook"**
2. Make sure the webhook shows as **"Active"** (green status)

### 6. Test the Webhook
1. In the webhook details, look for a **"Send Test"** or **"Test Webhook"** button
2. Send a test event (e.g., `order_created`)
3. Check your terminal - you should see logs starting with `🪝 WEBHOOK RECEIVED!`

## Verify Your Setup

### Check Webhook Logs in Lemon Squeezy
1. Click on your webhook in the dashboard
2. Look for **"Recent Deliveries"** or **"Logs"** section
3. You should see delivery attempts listed
4. Each delivery should show:
   - Status: `200 OK` (green)
   - Response time
   - Request/response details

### Check Your Terminal
When a webhook is received, you'll see:
```
🪝 WEBHOOK RECEIVED!
Headers: { ... }
URL: https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy
Raw body length: XXX
Raw body preview: {...}
Signature present: true
Secret configured: true
✅ SIGNATURE VERIFIED!
Event type: order_created
Custom data: { user_id: 'single-user' }
Full payload: { ... }
```

## Common Issues

### "Webhook delivery failed"
- Check that localtunnel is still running
- Verify the URL is exactly: `https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy`
- Make sure your dev server is running on port 3000

### "Invalid signature" errors
- Double-check the signing secret is exactly: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`
- No extra spaces or characters

### No webhook logs in terminal
- Webhook might not be enabled in Lemon Squeezy
- URL might be incorrect
- Check Lemon Squeezy webhook logs for errors

## Next Steps

After setting up the webhook:
1. Make a test purchase
2. Watch your terminal for webhook logs
3. Check the database to confirm user was upgraded
4. The billing page should show "Pro Plan" instead of "Payment Pending"
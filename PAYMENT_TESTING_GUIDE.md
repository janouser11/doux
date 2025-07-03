# Payment System Local Testing Guide

## Prerequisites

1. **Environment Variables**
   Make sure you have all payment-related environment variables set in `.env.local`:
   ```bash
   # LemonSqueezy
   LEMONSQUEEZY_API_KEY=your_api_key
   LEMONSQUEEZY_STORE_ID=195464
   LEMONSQUEEZY_WEBHOOK_SECRET=your_webhook_secret
   LEMONSQUEEZY_PRODUCT_ID=562383
   LEMONSQUEEZY_VARIANT_ID=874614
   ```

2. **Database Setup**
   The payment tables should already be created. If not, run:
   ```bash
   # Check if tables exist
   psql $DATABASE_URL -f sql/payment-system-check.sql
   
   # If not, run migration
   psql $DATABASE_URL -f sql/payment-system-migration.sql
   ```

## Testing Flow

### 1. Start the Development Server
```bash
npm run dev
```

### 2. Test Credit System (Free Tier)

1. **Sign in to the app**
   - Go to http://localhost:3000
   - Sign in with your password or Google

2. **Check initial credit status**
   - Look for the credit indicator in the header (shows "10/10")
   - Hover over it to see details

3. **Use credits by chatting**
   - Send messages in the chat interface
   - Each message uses 1 credit
   - Watch the indicator decrease (10/10 → 9/10 → 8/10...)

4. **Test credit warnings**
   - At 3 credits remaining: Yellow warning color
   - At 1 credit remaining: Orange warning color
   - At 0 credits: Red color, chat input disabled

5. **Test upgrade prompts**
   - When you hit 0 credits, you should see:
     - Upgrade modal popup
     - Disabled chat input
     - Error message below chat

### 3. Test Billing Page

1. **Navigate to Billing**
   - Click your user avatar → "Billing & Subscription"
   - Or go directly to http://localhost:3000/billing

2. **Free tier view should show:**
   - Current Plan: Doux Free
   - Daily AI Operations: X/10 used
   - "Upgrade to Pro" button
   - Pro benefits section

### 4. Test Upgrade Flow

1. **Click "Upgrade to Pro"** (from billing page or upgrade prompt)
   - Should redirect to LemonSqueezy checkout
   - URL: https://[store].lemonsqueezy.com/checkout/...

2. **Test checkout (TEST MODE)**
   - LemonSqueezy provides test card numbers:
     ```
     Card: 4242 4242 4242 4242
     Expiry: Any future date
     CVC: Any 3 digits
     ```

3. **After successful payment**
   - You'll be redirected to `/billing?upgraded=true`
   - Should see success message
   - Credit limit increased to 100
   - Subscription status: Active

### 5. Test Webhook Processing

1. **Use ngrok for local webhook testing** (recommended)
   ```bash
   # Install ngrok if you haven't
   brew install ngrok
   
   # Start ngrok tunnel
   ngrok http 3000
   ```

2. **Update LemonSqueezy webhook URL**
   - Go to LemonSqueezy dashboard
   - Settings → Webhooks
   - Update URL to: `https://[your-ngrok-url].ngrok.io/api/webhooks/lemonsqueezy`

3. **Test webhook events**
   - Make a test purchase
   - Cancel subscription
   - Update payment method

### 6. Test Pro Features

1. **Verify increased limits**
   - Credit indicator should show "X/100"
   - Can send 100 messages per day

2. **Test billing management**
   - View invoice history
   - Update payment method button
   - Cancel subscription button

### 7. Test Cancellation Flow

1. **Click "Cancel Subscription"**
   - Confirmation modal appears
   - Shows when access will end

2. **Confirm cancellation**
   - Subscription status changes to "Cancelling at period end"
   - Still have access until end date
   - Cannot re-cancel

### 8. Test Credit Reset

1. **Manual reset for testing**
   ```sql
   -- Reset credits for testing
   UPDATE user_credits 
   SET credits_used = 0, 
       credits_reset_at = NOW() + INTERVAL '1 day'
   WHERE user_id IS NULL; -- or your user_id
   ```

2. **Automatic reset**
   - Credits reset daily at midnight
   - Check `credits_reset_at` timestamp

## Quick SQL Commands for Testing

```sql
-- Check your current credit status
SELECT * FROM user_credits WHERE user_id IS NULL;

-- Manually use credits
UPDATE user_credits SET credits_used = 9 WHERE user_id IS NULL;

-- Switch to pro tier
UPDATE user_credits 
SET subscription_tier = 'pro', 
    daily_limit = 100,
    subscription_status = 'active'
WHERE user_id IS NULL;

-- Switch back to free
UPDATE user_credits 
SET subscription_tier = 'free', 
    daily_limit = 10,
    subscription_status = NULL
WHERE user_id IS NULL;

-- Check webhook events
SELECT * FROM subscription_events ORDER BY created_at DESC LIMIT 10;
```

## Testing Checklist

- [ ] Credit tracking works correctly
- [ ] Chat disabled at limit
- [ ] Upgrade prompt appears
- [ ] Billing page displays correctly
- [ ] Upgrade to LemonSqueezy works
- [ ] Webhook processes payment
- [ ] Pro features activate
- [ ] Invoice history shows
- [ ] Cancel subscription works
- [ ] Payment method update works
- [ ] Credits reset daily

## Troubleshooting

1. **Credits not updating**
   - Check browser console for errors
   - Verify `/api/user/credits` returns data
   - Check database directly

2. **Webhook not working**
   - Verify ngrok is running
   - Check webhook secret matches
   - Look at webhook logs in LemonSqueezy

3. **Checkout not loading**
   - Verify LemonSqueezy API key
   - Check product/variant IDs
   - Look at network tab for errors

4. **UI not updating after upgrade**
   - Refresh the page
   - Check if webhook was received
   - Verify database was updated

## Important Notes

- LemonSqueezy test mode doesn't charge real cards
- Webhooks are crucial for subscription updates
- Credits are checked before each AI operation
- The system works in both single-user and multi-tenant modes
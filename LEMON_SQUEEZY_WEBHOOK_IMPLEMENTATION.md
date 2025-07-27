# Lemon Squeezy Webhook Implementation Summary

## What Was Implemented

### 1. Created Webhook Endpoint ✅
- **File:** `/src/app/api/webhooks/lemonsqueezy/route.ts`
- **Features:**
  - Proper HMAC-SHA256 signature verification using hex encoding
  - Handles all subscription and order event types
  - Extracts user_id from custom_data in webhook payload
  - Updates user_credits table based on event type
  - Logs all events to subscription_events table
  - Supports single-user mode (null user_id)

### 2. Updated Checkout Creation ✅
- **File:** `/src/app/api/billing/checkout/route.ts`
- **Changes:**
  - Removed checkout_id pre-storage hack
  - Removed checkout_created_at logic
  - Added user_id to custom data in checkout request
  - Changed redirect URL to `/billing/success`
  - Simplified to only return checkout URL

### 3. Removed Manual Verification ✅
- **Deleted:** `/src/app/api/verify-payment/route.ts`
- **Note:** Frontend components still reference old endpoints but will need updating

### 4. Created Database Migration ✅
- **File:** `/migrations/remove-checkout-hack-columns.sql`
- **Changes:**
  - Drops checkout_id column from user_credits
  - Drops checkout_created_at column from user_credits
  - Adds explanatory comment to table

## Next Steps

### 1. Configure Webhook in Lemon Squeezy Dashboard
1. Go to Settings → Webhooks in Lemon Squeezy
2. Create new webhook:
   - **URL:** `https://doux.today/api/webhooks/lemonsqueezy` (for production)
   - **Secret:** `84fdae2fc2da0e6c5c64a4aaf61e821dee0`
   - **Events:** Select all order and subscription events

### 2. Set Environment Variable
Add to your `.env.local` and production environment:
```
LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0
```
**Note:** Using shortened secret due to Lemon Squeezy length requirements

### 3. Run Database Migration
Execute the migration in your Supabase SQL editor:
```sql
-- Run the migration file: migrations/remove-checkout-hack-columns.sql
```

### 4. Test the Implementation
1. Use ngrok for local testing: `ngrok http 3000`
2. Update webhook URL temporarily to ngrok URL
3. Make a test purchase and verify:
   - Webhook is received
   - Signature verification passes
   - User is upgraded to Pro
   - Event is logged in subscription_events

### 5. Update Frontend Components
The following components still reference old endpoints and may need updating:
- `/src/components/ui/UpgradePrompt.tsx`
- `/src/components/UpgradePage.tsx`

## Security Notes

- The webhook endpoint uses timing-safe comparison for signature verification
- All webhook events are logged for audit trail
- The implementation handles both multi-tenant and single-user modes
- Errors return appropriate HTTP status codes for Lemon Squeezy's retry mechanism

## Technical Details

### Webhook Signature Verification
```javascript
// Create HMAC with hex encoding
const hmac = createHmac('sha256', secret);
hmac.update(rawBody);
const digest = hmac.digest();

// Convert signature to buffer with hex encoding  
const signatureBuffer = Buffer.from(signature, 'hex');

// Use timing-safe comparison
if (!timingSafeEqual(digest, signatureBuffer)) {
  // Invalid signature
}
```

### Custom Data Flow
1. Checkout creation includes: `custom: { user_id: 'user-id-here' }`
2. Webhook receives this in: `payload.meta.custom_data.user_id`
3. This identifies which user to upgrade

## Production Checklist

- [ ] Set LEMONSQUEEZY_WEBHOOK_SECRET in production environment
- [ ] Configure webhook URL in Lemon Squeezy dashboard
- [ ] Run database migration in production
- [ ] Test with a real purchase in test mode
- [ ] Switch to live mode when ready
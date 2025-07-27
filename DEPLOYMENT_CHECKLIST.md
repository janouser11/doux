# Lemon Squeezy Webhook Deployment Checklist

## Pre-Deployment Checklist

### 1. Environment Variables ⬜
```bash
# Add to Vercel environment variables (Production & Preview)
LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0
```

**Note:** Using shortened secret due to Lemon Squeezy length requirements

### 2. Database Migration ⬜
Run in Supabase SQL Editor:
```sql
-- migrations/remove-checkout-hack-columns.sql
ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_id;

ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_created_at;

COMMENT ON TABLE user_credits IS 'Stores user subscription and credit information. Payment confirmations are handled via Lemon Squeezy webhooks, not manual verification.';
```

### 3. Verify Environment Configuration ⬜
Ensure these are already set:
- [ ] `LEMONSQUEEZY_API_KEY` - Already configured
- [ ] `LEMONSQUEEZY_STORE_ID` - Already configured  
- [ ] `LEMONSQUEEZY_VARIANT_ID` - Already configured
- [ ] `NEXT_PUBLIC_APP_URL` - Already configured

## Deployment Steps

### 1. Deploy Code to Vercel ⬜
```bash
git add .
git commit -m "feat: implement Lemon Squeezy webhook-based payment flow"
git push origin feature/payment-integration-prep
```

### 2. Configure Lemon Squeezy Webhook ⬜

1. Go to [Lemon Squeezy Dashboard](https://app.lemonsqueezy.com)
2. Navigate to **Settings → Webhooks**
3. Click **"Create New Webhook"**
4. Configure:
   - **Name:** "Production Webhook" (or "Test Webhook" for testing)
   - **URL:** `https://doux.today/api/webhooks/lemonsqueezy`
   - **Secret:** Use the same secret from environment variable
   - **Events to send:** Select all of these:
     - [ ] order_created
     - [ ] subscription_created
     - [ ] subscription_updated
     - [ ] subscription_cancelled
     - [ ] subscription_expired
     - [ ] subscription_payment_success
5. Click **"Save Webhook"**

### 3. Test Webhook Connection ⬜

In Lemon Squeezy webhook settings:
1. Click **"Send Test Event"**
2. Select event type: `order_created`
3. Check Vercel logs for successful processing
4. Verify in Supabase:
   ```sql
   -- Check if test event was logged
   SELECT * FROM subscription_events 
   ORDER BY created_at DESC 
   LIMIT 1;
   ```

## Local Testing Setup (Optional)

### 1. Install ngrok ⬜
```bash
brew install ngrok
```

### 2. Start Local Tunnel ⬜
```bash
ngrok http 3000
```

### 3. Update Webhook URL Temporarily ⬜
- Use ngrok URL: `https://xxxxx.ngrok.io/api/webhooks/lemonsqueezy`
- Keep secret the same

### 4. Test Complete Flow ⬜
1. Create test checkout
2. Complete payment
3. Verify webhook received
4. Check database updates

## Post-Deployment Verification

### 1. Webhook Endpoint Health ⬜
```bash
# Check endpoint is accessible (should return 405 for GET)
curl -I https://doux.today/api/webhooks/lemonsqueezy
```

### 2. First Real Transaction ⬜
1. Create a test mode checkout
2. Complete payment with test card
3. Monitor logs in Vercel dashboard
4. Verify in database:
   ```sql
   -- Check user was upgraded
   SELECT * FROM user_credits 
   WHERE subscription_tier = 'pro'
   ORDER BY updated_at DESC;
   
   -- Check event was logged
   SELECT * FROM subscription_events
   ORDER BY created_at DESC
   LIMIT 5;
   ```

### 3. Error Monitoring ⬜
- [ ] Set up Vercel monitoring alerts
- [ ] Check for any 500 errors in logs
- [ ] Monitor webhook retry attempts in LS dashboard

## Rollback Plan

If issues occur:

### 1. Immediate Rollback ⬜
```bash
# Revert to previous deployment in Vercel
# Go to Vercel Dashboard → Deployments → Redeploy previous version
```

### 2. Disable Webhook ⬜
- Go to LS Dashboard → Webhooks
- Disable the webhook temporarily

### 3. Manual Verification (Emergency) ⬜
- Check recent orders in LS dashboard
- Manually update affected users in database

## Success Criteria

- [ ] Webhook endpoint returns 200 for valid requests
- [ ] Signature verification working (401 for invalid)
- [ ] Users upgraded to Pro upon payment
- [ ] Events logged in subscription_events table
- [ ] No errors in production logs
- [ ] Checkout flow works end-to-end

## Common Issues & Solutions

### "Invalid signature" errors
- Verify LEMONSQUEEZY_WEBHOOK_SECRET matches exactly
- Check for whitespace in environment variable
- Ensure webhook secret in LS matches env var

### "Missing user_id" in webhook
- Verify checkout includes custom data
- Check user_id is passed correctly
- For single-user mode, expects null/undefined

### Database not updating
- Check Supabase connection
- Verify service key permissions
- Check for RLS policies blocking updates

## Monitoring

### Daily Checks (First Week)
- [ ] Check subscription_events for new entries
- [ ] Verify no 500 errors in webhook logs
- [ ] Confirm successful user upgrades
- [ ] Monitor LS webhook delivery status

### Weekly Checks
- [ ] Review webhook performance metrics
- [ ] Check for any failed webhook deliveries
- [ ] Audit user_credits for consistency

## Contact for Issues

- **Lemon Squeezy Support:** support@lemonsqueezy.com
- **Webhook Issues:** Check LS Dashboard → Webhooks → Delivery Logs
- **Database Issues:** Supabase Dashboard → Logs

## Final Notes

- Test mode transactions are safe and won't charge real cards
- Webhook logs are retained for 30 days in LS dashboard
- Always test with small amounts first
- Keep webhook secret secure and rotate periodically
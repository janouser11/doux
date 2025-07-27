# Webhook Troubleshooting Checklist

## ✅ Local Environment

- [ ] **App running on localhost:3000**
  ```bash
  npm run dev
  ```

- [ ] **Webhook endpoint responds to direct curl test**
  ```bash
  # Should return 405
  curl -I http://localhost:3000/api/webhooks/lemonsqueezy
  ```

- [ ] **Tunnel active and accessible from internet**
  ```bash
  # Should be running: npx localtunnel --port 3000
  # Test it works:
  curl -I https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy
  ```

- [ ] **Webhook secret matches in .env.local**
  ```bash
  # Check .env.local has:
  LEMONSQUEEZY_WEBHOOK_SECRET=84fdae2fc2da0e6c5c64a4aaf61e821dee0
  ```

## ✅ Lemon Squeezy Configuration

- [ ] **Webhook exists in LS dashboard**
  - Go to Settings → Webhooks
  - Should see your webhook listed

- [ ] **Webhook URL points to tunnel + /api/webhooks/lemonsqueezy**
  - URL should be: `https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy`
  - No trailing slash
  - HTTPS not HTTP

- [ ] **Webhook secret matches local secret exactly**
  - Secret: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`
  - No extra spaces or characters

- [ ] **Required events selected**
  - ✅ order_created
  - ✅ subscription_created
  - ✅ subscription_payment_success
  - ✅ subscription_updated
  - ✅ subscription_cancelled
  - ✅ subscription_expired

- [ ] **Webhook is enabled (not disabled)**
  - Should show "Active" status
  - Green indicator

## ✅ Payment Flow

- [ ] **Test payment completed successfully**
  - Used test card: 4242 4242 4242 4242
  - Payment went through
  - Redirected to /billing/success

- [ ] **User authenticated properly**
  - Logged in before checkout
  - Session active

- [ ] **Custom data (user_id: 'single-user') passed in checkout**
  - Check checkout creation logs
  - Should include custom data

## ✅ Webhook Delivery

- [ ] **LS webhook logs show delivery attempts**
  - In LS Dashboard → Webhooks → Click your webhook
  - Check "Recent Deliveries" or "Logs"
  - Should see attempts listed

- [ ] **No error messages in LS webhook logs**
  - Status should be 200 OK
  - No timeout errors
  - No connection errors

- [ ] **Webhook endpoint receives requests (check terminal logs)**
  - Should see: `🪝 WEBHOOK RECEIVED!`
  - Headers logged
  - Payload logged

- [ ] **Signature verification passes**
  - Should see: `✅ SIGNATURE VERIFIED!`
  - No "Invalid signature" errors

- [ ] **Database updates after webhook processing**
  - User upgraded to 'pro' tier
  - subscription_status = 'active'
  - daily_limit = 1000

## 🔍 Quick Diagnostic Commands

### 1. Test webhook manually
```bash
node test-webhook-manual.js
```

### 2. Check database state
```sql
-- Run in Supabase SQL Editor
SELECT subscription_tier, subscription_status, last_webhook_event 
FROM user_credits 
WHERE user_id IS NULL;
```

### 3. Check webhook events
```sql
SELECT COUNT(*) FROM subscription_events;
```

### 4. Monitor real-time logs
```bash
# Watch your terminal running npm run dev
# Should see webhook logs when received
```

## 🚨 Common Issues & Fixes

### "No webhook received"
1. Check tunnel is still running
2. Verify webhook URL in LS exactly matches tunnel URL
3. Make sure webhook is enabled in LS

### "Invalid signature"
1. Secret in .env.local doesn't match LS webhook secret
2. Extra whitespace in secret
3. Wrong secret being used

### "Database not updating"
1. Webhook received but processing failed
2. Check terminal for error logs
3. Verify subscription_events table exists

### "Payment pending forever"
1. Webhook never reached your app
2. Check LS webhook logs for delivery failures
3. Tunnel might have disconnected

## 📞 Need More Help?

If all checks pass but webhook still not working:

1. **Share these logs:**
   - Terminal output when making payment
   - Lemon Squeezy webhook delivery logs
   - Database query results

2. **Try manual test:**
   ```bash
   node test-webhook-manual.js
   ```
   If this works, issue is with LS → tunnel connection

3. **Check network:**
   - Firewall blocking incoming connections?
   - VPN interfering with tunnel?
   - Corporate network restrictions?
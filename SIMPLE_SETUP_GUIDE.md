# 🚀 Simple Setup Guide - Lemon Squeezy Webhooks

## ✅ What's Already Done
- Webhook endpoint created and tested
- Signature verification working
- All tests passing (23/23)
- Webhook secret generated and saved in `.env.local`

## 📋 You Only Need to Do These 4 Steps

### Step 1: Add Webhook Secret to Vercel
1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Select your project
3. Go to **Settings** → **Environment Variables**
4. Add this variable to **Production** and **Preview**:
   ```
   LEMONSQUEEZY_WEBHOOK_SECRET = 84fdae2fc2da0e6c5c64a4aaf61e821dee0
   ```
5. Click **Save**

### Step 2: Run Database Migration ⚠️ IMPORTANT - DO THIS FIRST!
1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Go to **SQL Editor**
4. Copy and paste the contents of `READY_TO_RUN_MIGRATION.sql`
5. Click **Run**
6. Verify result shows "0 rows" (meaning old columns are removed)

**Note:** This migration also creates the `subscription_events` table needed for webhook logging.

### Step 3: Configure Lemon Squeezy Webhook
1. Go to [Lemon Squeezy Dashboard](https://app.lemonsqueezy.com)
2. Navigate to **Settings** → **Webhooks**
3. Click **"+ New Webhook"**
4. Fill in:
   - **Name**: Production Webhook
   - **URL**: `https://doux.today/api/webhooks/lemonsqueezy`
   - **Signing secret**: `84fdae2fc2da0e6c5c64a4aaf61e821dee0`
5. Select these events:
   - ✅ order_created
   - ✅ subscription_created
   - ✅ subscription_updated
   - ✅ subscription_cancelled
   - ✅ subscription_expired
   - ✅ subscription_payment_success
6. Click **Save**

### Step 4: Deploy & Test
1. Deploy to Vercel:
   ```bash
   git add .
   git commit -m "feat: implement Lemon Squeezy webhook-based payments"
   git push
   ```

2. **Final Test** (the only test you need to do):
   - Go to your live site
   - Click "Upgrade to Pro"
   - Use test card: `4242 4242 4242 4242`
   - Complete payment
   - You should be upgraded immediately

## ✅ That's It!

The webhook will automatically:
- Receive payment confirmation from Lemon Squeezy
- Verify the signature for security
- Upgrade your account to Pro
- Log the event for debugging

## 🔧 If Something Goes Wrong

Check these in order:
1. **Vercel Logs** - Look for webhook requests
2. **Lemon Squeezy Dashboard** → **Webhooks** → **Logs** - Check delivery status
3. **Supabase** - Query: `SELECT * FROM subscription_events ORDER BY created_at DESC LIMIT 5;`

Common fixes:
- **"Invalid signature"** → Double-check the webhook secret matches exactly
- **No webhook received** → Verify the URL in LS dashboard
- **User not upgraded** → Check if migration was run successfully
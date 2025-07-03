# 🧪 Quick Payment Testing Steps

## 1. Start Fresh (2 minutes)
```bash
# Start the app
npm run dev

# In another terminal, reset to free tier
node scripts/setup-payment-testing.js
# Choose option 1
```

## 2. Test Credit System (3 minutes)
1. Open http://localhost:3000
2. Sign in
3. Look at header - should show "⚡ 10/10"
4. Send 8 chat messages
5. Watch indicator change color:
   - Green (10-8 credits)
   - Yellow (3 credits) ⚠️
   - Orange (1 credit) 🟠
   - Red (0 credits) 🔴

## 3. Test Limit Reached (1 minute)
1. Use all 10 credits
2. You should see:
   - ❌ Chat input disabled
   - 🔴 Red credit indicator
   - 📢 Upgrade modal popup
   - 💬 "Daily limit reached" message

## 4. Test Billing Page (2 minutes)
1. Click avatar → "Billing & Subscription"
2. Should see:
   - Plan: Doux Free
   - Usage: 10/10 used
   - "Upgrade to Pro" button
   - Benefits list

## 5. Test Upgrade Flow (3 minutes)
1. Click "Upgrade to Pro"
2. You'll go to LemonSqueezy checkout
3. Use test card: `4242 4242 4242 4242`
4. After payment, redirected to `/billing?upgraded=true`
5. Should see:
   - ✅ Success message
   - ⚡ 100/100 credits
   - Plan: Doux Pro

## 6. Quick Pro Test (1 minute)
```bash
# Simulate Pro subscription
node scripts/setup-payment-testing.js
# Choose option 4
```
- Refresh browser
- Should show "⚡ 100/100" with PRO badge
- Can send 100 messages

## Total Test Time: ~12 minutes

---

## 🚀 Even Quicker Test (3 minutes)

Just want to see if it works?

```bash
# 1. Start app
npm run dev

# 2. Set near limit
node scripts/setup-payment-testing.js  # Choose 2

# 3. Open http://localhost:3000
# 4. Send 2 messages to trigger upgrade prompt
# 5. Click upgrade to see LemonSqueezy checkout
```

That's it! The core payment flow is working. 🎉
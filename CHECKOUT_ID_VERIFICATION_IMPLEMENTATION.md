# Checkout ID Based Verification Implementation

## Overview
Implemented a solution to handle Lemon Squeezy's redirect behavior where no parameters are sent after payment completion. The solution stores the checkout_id during creation and uses it for verification via the Lemon Squeezy orders API.

## Problem Solved
- Lemon Squeezy redirect URL doesn't include any parameters (no order_id)
- Redirect URLs were using 0.0.0.0:3000 instead of proper domain
- No way to connect payment completion with user account

## Solution Implemented

### Part 1: Store Checkout ID ✅
**Files Updated:**
- `/src/app/api/billing/checkout/route.ts` - Already storing checkout_id
- `/src/app/api/subscription/checkout/route.ts` - Updated to use NextAuth and store checkout_id

**Database Storage:**
```javascript
await supabase
  .from('user_credits')
  .upsert({
    user_id: userId,
    checkout_id: checkoutId,
    checkout_created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }, {
    onConflict: 'user_id'
  });
```

### Part 2: Updated Verification Logic ✅
**File**: `/src/app/api/verify-payment/route.ts`

**New Flow:**
1. Get authenticated user's stored checkout_id
2. Call Lemon Squeezy API: `GET /v1/orders?filter[checkout_id]={checkout_id}`
3. Find paid order from the response array
4. Upgrade user to Pro
5. Clear checkout_id to prevent reuse

**Key Changes:**
```javascript
// Get stored checkout_id
const { data: userCredit } = await supabase
  .from('user_credits')
  .select('checkout_id, checkout_created_at')
  .eq('user_id', userId)
  .single();

// Fetch orders for this checkout
const lsResponse = await fetch(
  `https://api.lemonsqueezy.com/v1/orders?filter[checkout_id]=${checkoutId}`,
  { headers: { ... } }
);

// Find paid order
const paidOrder = orders.find(order => order.attributes.status === 'paid');
```

### Part 3: Fixed Redirect URLs ✅
**Proper URL Construction:**
```javascript
// Get proper base URL for redirects
const host = req.headers.get('host') || req.headers.get('x-forwarded-host');
const protocol = req.headers.get('x-forwarded-proto') || 'http';
const baseUrl = process.env.NEXTAUTH_URL || `${protocol}://${host}` || 'http://localhost:3000';

// Use baseUrl for all redirects
return NextResponse.redirect(new URL('/billing?success=true', baseUrl));
```

**Result:**
- Development: `http://localhost:3000/billing?success=true`
- Production: `https://yourapp.com/billing?success=true`
- No more `0.0.0.0:3000` URLs

### Part 4: Cleanup Mechanism ✅
**Automatic Cleanup:**
- Clears checkout IDs older than 24 hours on each verification request
- Prevents database bloat from abandoned checkouts
- Includes validation to prevent using expired checkouts

**Database Migration:**
```sql
-- Add checkout_created_at column
ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS checkout_created_at TIMESTAMPTZ;

-- Index for efficient cleanup
CREATE INDEX IF NOT EXISTS idx_user_credits_checkout_created_at 
ON user_credits(checkout_created_at) 
WHERE checkout_created_at IS NOT NULL;
```

## Success Flow

1. **Checkout Creation**
   - User initiates checkout
   - System stores checkout_id with timestamp
   - User redirected to Lemon Squeezy

2. **Payment Completion**
   - User completes payment
   - LS redirects to `/api/verify-payment` (no parameters)

3. **Verification**
   - System retrieves stored checkout_id for authenticated user
   - Fetches orders from LS API using checkout_id filter
   - Finds paid order and upgrades user
   - Clears checkout_id to prevent reuse

4. **Final Redirect**
   - User redirected to `http://localhost:3000/billing?success=true`
   - Billing page shows Pro status

## Error Handling

- **No stored checkout_id**: Redirect with `error=no_checkout_found`
- **Expired checkout (>24h)**: Redirect with `error=checkout_expired`
- **No paid order found**: Redirect with `error=payment_pending`
- **API errors**: Redirect with `error=verification_failed`

## Testing Instructions

1. **Apply Database Migration**:
   ```sql
   -- Run in Supabase SQL editor
   ALTER TABLE user_credits 
   ADD COLUMN IF NOT EXISTS checkout_created_at TIMESTAMPTZ;
   ```

2. **Test Flow**:
   - Start dev server: `npm run dev`
   - Log in to application
   - Create checkout (upgrade prompt)
   - Complete payment in LS test mode
   - Observe redirect to verification endpoint
   - Verify Pro status on billing page

## Benefits

✅ **No Parameter Dependency**: Works regardless of what LS sends
✅ **Secure**: Only authenticated users can verify their own checkouts
✅ **Clean**: Automatic cleanup of expired checkouts
✅ **Reliable**: Uses LS API to verify actual payment status
✅ **Proper URLs**: All redirects use correct domain names

## Debug Logging

The verification endpoint includes comprehensive logging:
- All URL parameters from LS (if any)
- Stored checkout_id retrieval
- Orders API response
- Order status verification
- Cleanup operations

This implementation ensures reliable payment verification even when Lemon Squeezy doesn't send any parameters in the redirect URL.
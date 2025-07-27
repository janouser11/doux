# Checkout ID Debug Logging Implementation

## Overview
Added comprehensive debug logging to track checkout_id storage and retrieval issues. The logging helps identify whether the problem is in storing the checkout_id during creation or retrieving it during verification.

## Debug Logging Added

### 1. Checkout Creation (Storage) - Both Endpoints ✅

#### `/src/app/api/billing/checkout/route.ts`
- Logs when checkout is created successfully
- Shows exact data being stored (user_id, checkout_id, timestamp)
- Logs database operation result (success/failure)
- Performs immediate verification read to confirm storage
- Shows any database errors with full details

#### `/src/app/api/subscription/checkout/route.ts`
- Same comprehensive logging as billing checkout
- Shows authenticated user_id being used
- Verifies data is readable after storage

**Key Log Points:**
```
[checkout] ===== CHECKOUT CREATION DEBUG =====
[checkout] Attempting to store checkout_id in database:
[checkout] Storage data: { user_id, checkout_id, checkout_created_at, ... }
[checkout] ✅ SUCCESS: Checkout_id stored in database
[checkout] ✅ Verification: Data successfully stored and readable
```

### 2. Verification (Retrieval) ✅

#### `/src/app/api/verify-payment/route.ts`
- Logs the exact user_id being used for lookup
- Shows the database query details
- Logs query results (data found or null)
- **Important**: Also tries single-user mode (user_id = null) as fallback
- Shows if checkout_id is found and its details

**Key Log Points:**
```
[verify-payment] ===== CHECKOUT RETRIEVAL DEBUG =====
[verify-payment] Looking for checkout_id for user: 117624897...
[verify-payment] Query details: { table: 'user_credits', filter: 'user_id = ...' }
[verify-payment] Query executed. Results: { data: {...} or null }
[verify-payment] Single-user mode query results: {...}
[verify-payment] ✅ Found checkout_id: 610e4455...
```

## Key Issues to Look For

### 1. User ID Mismatch
The billing checkout uses `userId = null` (single-user mode), while the subscription checkout uses the authenticated user's ID. The verification endpoint now checks both:
- First tries with authenticated user_id
- Falls back to user_id = null if not found

### 2. Database Schema Issues
The logs will show if:
- Column `checkout_created_at` is missing (migration needed)
- Upsert conflicts are happening
- Data is being overwritten

### 3. Timing Issues
- Logs show timestamps to verify data freshness
- Shows if checkout is expired (>24 hours old)

## Expected Log Flow

### Successful Flow:
1. **Checkout Creation:**
   ```
   [checkout] ✅ SUCCESS: Checkout_id stored in database
   [checkout] ✅ Verification: Data successfully stored and readable
   ```

2. **Payment Verification:**
   ```
   [verify-payment] ✅ Found checkout_id: 610e4455...
   [verify-payment] Checkout details: { checkout_id, created_at, user_id }
   ```

### Failure Scenarios:

1. **Storage Failure:**
   ```
   [checkout] ❌ FAILED to store checkout_id: {error details}
   ```

2. **Retrieval Failure:**
   ```
   [verify-payment] ❌ No stored checkout_id found
   ```

## Action Items Based on Logs

1. **If storage fails**: Check database permissions, schema, column existence
2. **If retrieval fails**: Check user_id matching, query logic
3. **If both succeed but still fails**: Check data persistence, cleanup logic

## Migration Reminder
If you see errors about `checkout_created_at` column not existing, run:
```sql
ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS checkout_created_at TIMESTAMPTZ;
```

The debug logs will clearly show which part of the process is failing, making it easy to fix the underlying issue.
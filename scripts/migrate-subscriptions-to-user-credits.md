# Migration: Remove Redundant Subscriptions Table

## Summary
The `subscriptions` table is redundant because `user_credits` already contains all subscription information. This migration updates all billing routes to use `user_credits` instead.

## Database Changes

1. Add missing field to user_credits:
```sql
ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS customer_portal_url TEXT;
```

2. The subscriptions table can be dropped after migration is complete.

## Code Changes Required

### 1. `/api/billing/status/route.ts` ✅ DONE
- Changed from `subscriptions` to `user_credits` table
- Maps subscription_tier and subscription_status to proper status

### 2. `/api/billing/checkout/route.ts`
- Change subscription check to use `user_credits`
- Check `subscription_tier` instead of `status`

### 3. `/api/billing/verify-checkout/route.ts`
- Update to create/update `user_credits` record
- Set proper subscription fields

### 4. `/api/billing/cancel/route.ts`
- Update to modify `user_credits` record
- Set subscription_status to 'cancelled'

## Field Mapping

| subscriptions table | user_credits table |
|-------------------|-------------------|
| user_id | user_id |
| status | subscription_status OR subscription_tier |
| lemon_squeezy_subscription_id | subscription_id |
| checkout_id | (not stored - add if needed) |
| customer_portal_url | customer_portal_url (after migration) |

## Benefits
1. Single source of truth for user subscription data
2. No data synchronization issues
3. Simpler codebase
4. Credits and subscription data in one place
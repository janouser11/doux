# Subscription Architecture Refactoring

## Current Problems
1. Two tables storing overlapping subscription data
2. Sync issues between tables
3. Confusing data flow

## Better Architecture Options

### Option 1: Use Only `subscriptions` Table (Recommended)
- **Pros**: Single source of truth, no sync issues
- **Cons**: Need to update all app code that reads from `user_credits`
- **Changes**: 
  - Keep subscription data in `subscriptions` table only
  - Add `credits_used`, `credits_reset_at`, `daily_limit` columns to `subscriptions`
  - Update all API routes to read from `subscriptions` instead of `user_credits`

### Option 2: Use Only `user_credits` Table
- **Pros**: Minimal code changes
- **Cons**: Mixing concerns (credits + subscriptions)
- **Changes**:
  - Drop `subscriptions` table
  - Rename `user_credits` to something like `user_accounts` or `user_billing`

### Option 3: Keep Both but with Clear Separation
- **Pros**: Separation of concerns
- **Cons**: Still have two tables
- **Changes**:
  - `subscriptions`: Only LemonSqueezy data (subscription_id, status, customer_id)
  - `user_credits`: Only credit tracking (credits_used, daily_limit, reset_at)
  - Use a VIEW to join them for the app

## Recommendation: Option 1
Consolidate everything into the `subscriptions` table:
1. It already has the tenant relationship
2. It's the natural place for subscription data
3. Credits are derived from subscription status anyway

## Migration Steps
1. Add credit columns to `subscriptions` table
2. Migrate existing data
3. Update API routes to use `subscriptions`
4. Drop `user_credits` table
# Doux Payment System Database Migration

This directory contains the database migration scripts for implementing the Doux payment system with LemonSqueezy integration.

## Migration Files

1. **payment-system-migration.sql** - Main migration script that adds payment tracking
2. **payment-system-rollback.sql** - Rollback script to remove all payment changes
3. **payment-system-test.sql** - Test script to verify migration success

## Prerequisites

Before running the migration:
1. **BACKUP YOUR DATABASE** - This migration modifies the schema
2. Ensure you have admin access to your Supabase project
3. Have your LemonSqueezy account ready (for Phase 1 setup)

## Running the Migration

### Step 1: Backup Your Database

```bash
# Export your current database
pg_dump your_database_url > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Step 2: Run the Migration

Run the migration in your Supabase SQL Editor:

1. Go to your Supabase Dashboard
2. Navigate to SQL Editor
3. Copy the contents of `payment-system-migration.sql`
4. Paste and execute the script
5. Check for any errors in the output

### Step 3: Verify the Migration

Run the test script to verify everything is working:

1. Copy the contents of `payment-system-test.sql`
2. Paste and execute in SQL Editor
3. All tests should pass with green checkmarks

Expected output:
```
=== TEST 1: Checking if all tables exist ===
✅ user_credits table exists
✅ subscription_events table exists
✅ payment_methods table exists
...
🎉 ALL TESTS PASSED! Payment system migration verified successfully.
```

### Step 4: Verify in Production/Staging

After running the migration, verify the following:

1. Check that tables exist:
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_name IN ('user_credits', 'subscription_events', 'payment_methods');
```

2. Check initial credit records:
```sql
SELECT * FROM user_credits;
```

3. Test credit functions:
```sql
-- Check if user can use AI (should return true with 10 daily limit)
SELECT can_use_ai_operation(NULL);

-- Use a credit
SELECT use_ai_credit(NULL);
```

## Rollback Instructions

If you need to rollback the migration:

1. Run `payment-system-rollback.sql` in SQL Editor
2. This will remove all payment-related tables and functions
3. Your database will be restored to its pre-migration state

**WARNING**: Rollback will delete all subscription data!

## What This Migration Does

### New Tables Created

1. **user_credits** - Tracks credit usage and subscription status
   - `subscription_tier` (free/pro)
   - `daily_limit` (10 for free, 100 for pro)
   - `credits_used` (resets daily)
   - LemonSqueezy subscription tracking fields

2. **subscription_events** - Webhook event history
   - Stores all subscription lifecycle events
   - Used for debugging and audit trail

3. **payment_methods** - Payment method information
   - Card brand and last 4 digits
   - For displaying in billing UI

### New Functions Created

1. **can_use_ai_operation(user_id)** - Check if user has credits available
2. **use_ai_credit(user_id)** - Deduct a credit when AI is used
3. **initialize_user_credits(user_id)** - Set up credits for new users
4. **update_subscription_status(...)** - Handle webhook updates

### Automatic Features

- Credits reset daily at midnight UTC
- Subscription tier determines daily limit
- Row Level Security configured for multi-tenant mode
- Automatic timestamps on all tables

## Next Steps After Migration

1. **Configure Environment Variables**:
   ```env
   LEMONSQUEEZY_API_KEY=
   LEMONSQUEEZY_STORE_ID=
   LEMONSQUEEZY_WEBHOOK_SECRET=
   LEMONSQUEEZY_PRODUCT_ID=
   LEMONSQUEEZY_VARIANT_ID=
   ```

2. **Set up LemonSqueezy**:
   - Create "Doux Pro" product
   - Configure webhook endpoints
   - Set up monthly subscription variant

3. **Update Application Code**:
   - Implement webhook endpoint
   - Add credit checking to AI operations
   - Build subscription UI components

## Troubleshooting

### Migration Fails
- Check for existing tables with same names
- Ensure you have proper permissions
- Check Supabase logs for detailed errors

### Tests Fail
- Verify all migration steps completed
- Check that functions were created
- Ensure RLS policies don't block operations

### Credits Not Working
- Check if user_credits record exists
- Verify timezone settings for reset
- Check function permissions

## Support

If you encounter issues:
1. Check the Supabase logs
2. Verify all migration steps completed
3. Test individual functions manually
4. Review the rollback option if needed
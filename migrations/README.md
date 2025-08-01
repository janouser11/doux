# Database Migrations

## Multi-Tenant Subscriptions Migration

**File:** `create-tenant-subscriptions-table.sql`

This migration updates the subscriptions table to work with the multi-tenant architecture.

### What it does:
1. Renames the old `subscriptions` table (that referenced auth.users) to `subscriptions_old`
2. Creates a new `subscriptions` table that references the `tenants` table
3. Adds proper indexes and RLS policies
4. Creates a `subscription_events` table for webhook history

### To run this migration:
1. Go to your Supabase SQL Editor
2. Run the contents of `create-tenant-subscriptions-table.sql`
3. The webhook handler will now work correctly with tenant IDs

### Important:
- This assumes you already have a `tenants` table in your database
- The old subscriptions data is preserved in `subscriptions_old` if you need it
- After running this migration, test a payment to ensure webhooks work correctly
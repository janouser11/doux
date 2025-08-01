# Database Migrations

## Multi-Tenant Subscriptions Migration

**File:** `create-tenant-subscriptions-table.sql`

This migration sets up the complete multi-tenant architecture with subscriptions.

### What it does:
1. **Creates the `tenants` table** with Google OAuth support
2. **Creates the `get_or_create_tenant` function** used by NextAuth
3. Renames the old `subscriptions` table to `subscriptions_old` (preserves data)
4. Creates a new `subscriptions` table that references the `tenants` table
5. Adds proper indexes and RLS policies for both tables
6. Creates a `subscription_events` table for webhook history

### To run this migration:
1. Go to your Supabase SQL Editor
2. Run the contents of `create-tenant-subscriptions-table.sql`
3. The webhook handler will now work correctly with tenant IDs

### Important:
- This migration creates the `tenants` table if it doesn't exist
- The old subscriptions data is preserved in `subscriptions_old` if you need it
- The RLS policy fix: `(auth.jwt() ->> 'tenant_id')::uuid` with proper parentheses
- After running this migration, test a payment to ensure webhooks work correctly

### Error Fixes:
- Fixed: `invalid input syntax for type uuid: "tenant_id"` - Added parentheses in RLS policy
- Fixed: `column "tenant_id" does not exist` - Changed RLS to use email-based lookup instead
- Fixed: Missing `tenants` table - Now created as part of the migration
- Fixed: Missing `get_or_create_tenant` function - Now included

### RLS Policy Notes:
- The JWT token from NextAuth doesn't include `tenant_id` at the database level
- RLS policies now use email-based lookup to match tenants
- Service role (used by webhooks) has full access
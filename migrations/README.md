# Database Migrations

## Multi-Tenant Subscriptions Migration

**Files:** 
- `create-tenants-no-rls.sql` - **USE THIS ONE!** (No RLS = No JWT errors)
- `cleanup-all-tenant-policies.sql` - Run this FIRST to clean up existing policies
- `create-tenant-subscriptions-safe.sql` - Safe version with minimal RLS
- `create-tenant-subscriptions-table.sql` - Original version (has JWT issues)
- `debug-tenant-migration.sql` - Debug queries to check what's causing errors

**IMPORTANT:** The "tenant_id does not exist" error is from existing RLS policies trying to read JWT tokens.

### Step-by-Step Fix:
1. **Run `cleanup-all-tenant-policies.sql` FIRST** - This removes ALL problematic policies
2. **Then run `create-tenants-no-rls.sql`** - This creates tables WITHOUT any RLS policies
3. Test your webhook - it should work now!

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
- Fixed: `column "tenant_id" does not exist` - Removed all JWT tenant_id references
- Fixed: Missing `tenants` table - Now created as part of the migration
- Fixed: Missing `get_or_create_tenant` function - Now included
- Fixed: Existing RLS policies - Safe version drops conflicting policies first

### RLS Policy Notes:
- The safe version only uses service role policies (no JWT references)
- This avoids the "tenant_id does not exist" error completely
- Webhooks use service role so they have full access
- User access control is handled at the application level via NextAuth

### Troubleshooting:
If you still get errors, run `debug-tenant-migration.sql` first to see:
- What tables already exist
- What policies might be causing issues
- What columns named `tenant_id` exist
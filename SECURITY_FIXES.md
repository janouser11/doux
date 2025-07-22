# Database Security Fixes

## Overview

This document summarizes the security fixes applied to address vulnerabilities identified by the database linter for the Doux task manager application.

## Issues Addressed

### 1. Missing `SET search_path` in Functions

**Issue**: Functions were missing the `SET search_path = ''` parameter, making them vulnerable to SQL injection via search path manipulation.

**Fixed Functions**:
- ✅ `update_updated_at_column()` - Trigger function for updating timestamps
- ✅ `set_completed_at()` - Trigger function for tracking task completion
- ✅ `archive_task_operation()` - Function for archiving task operations to ML training data
- ✅ `calculate_daily_metrics()` - Function for aggregating daily usage metrics
- ✅ `trigger_archive_task_operation()` - Trigger function for automatic task archiving

**Fix Applied**: Added `SET search_path = ''` to all functions and fully qualified all table references with `public.` schema prefix.

### 2. Missing Row Level Security on `daily_usage_metrics`

**Issue**: The `daily_usage_metrics` table was exposed via PostgREST without Row Level Security enabled.

**Fix Applied**:
- ✅ Enabled RLS on the table
- ✅ Created `service_role_full_access` policy for system operations
- ✅ Created `authenticated_users_read_metrics` policy for read-only access to aggregated data

### 3. Multi-Tenant Functions in Production

**Note**: The security audit reported issues with several functions that exist in production but aren't in the source control:
- `use_ai_credit` - Likely a trigger function for credit system
- `check_and_deduct_credit` - Found in `sql/update-rate-limits.sql`, already fixed
- `can_use_ai_operation` - Production-only function
- `initialize_user_credits` - Production-only function
- `update_subscription_status` - Production-only function

The migration includes:
- Automatic fix for `check_and_deduct_credit` (found in source)
- Detection logic for production-only functions
- Template implementations with proper security settings

### 4. Production View

**Note**: The `current_subscriptions` view mentioned in the security audit may exist in production but isn't in source control. The migration includes detection logic for this view.

## Migration Files

### Created Files

1. **`migrations/fix-database-security.sql`**
   - Contains all security fixes
   - Can be applied to both staging and production databases
   - Includes conditional fixes for multi-tenant functions if they exist

2. **Updated `database.sql`**
   - Main schema file updated with secure function definitions
   - All functions now include `SET search_path = ''`
   - All table references fully qualified with `public.` schema

## Deployment Instructions

1. **Backup your database** before applying any migrations

2. **Apply the migration**:
   ```sql
   -- In Supabase SQL Editor
   -- Run the contents of migrations/fix-database-security.sql
   ```

3. **Verify the fixes**:
   ```sql
   -- Check that functions have search_path set
   SELECT proname, prosecdef, proconfig
   FROM pg_proc
   WHERE proname IN (
     'update_updated_at_column',
     'set_completed_at',
     'archive_task_operation',
     'calculate_daily_metrics',
     'trigger_archive_task_operation'
   );
   
   -- Check RLS is enabled on daily_usage_metrics
   SELECT relname, relrowsecurity
   FROM pg_class
   WHERE relname = 'daily_usage_metrics';
   ```

## Testing

After applying the migration:

1. **Test trigger functions**:
   - Create, update, and delete tasks
   - Verify `updated_at` and `completed_at` fields update correctly

2. **Test archive functions**:
   - Perform task operations
   - Check that `task_archive` table receives entries

3. **Test RLS policies**:
   - Verify service role can access `daily_usage_metrics`
   - Verify authenticated users can read but not modify metrics

## Security Best Practices

1. **Always use `SET search_path = ''`** in all functions
2. **Fully qualify table references** with schema names (e.g., `public.tasks`)
3. **Enable RLS** on all tables exposed via PostgREST
4. **Use appropriate policies** to control access based on roles
5. **Avoid SECURITY DEFINER** views when possible

## Future Considerations

When implementing the multi-tenant architecture:
1. Ensure all new functions include `SET search_path = ''`
2. Apply the same security patterns to credit-related functions
3. Review and secure any new views or functions added

## Compliance

These fixes ensure compliance with PostgreSQL security best practices and protect against:
- SQL injection via search path manipulation
- Unauthorized data access through PostgREST
- Privilege escalation attacks
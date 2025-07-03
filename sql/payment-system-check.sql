-- ============================================================================
-- Payment System Migration Check (Returns visible results)
-- ============================================================================

-- Check 1: List all payment tables
SELECT 'Tables Check' as check_type, table_name, 'EXISTS' as status
FROM information_schema.tables 
WHERE table_name IN ('user_credits', 'subscription_events', 'payment_methods')
AND table_schema = 'public'
ORDER BY table_name;

-- Check 2: List all payment functions
SELECT 'Functions Check' as check_type, proname as function_name, 'EXISTS' as status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
AND p.proname IN ('initialize_user_credits', 'can_use_ai_operation', 'use_ai_credit', 'update_subscription_status')
ORDER BY proname;

-- Check 3: Show user_credits table structure
SELECT 'Table Structure' as check_type, 
       column_name, 
       data_type, 
       is_nullable,
       column_default
FROM information_schema.columns
WHERE table_name = 'user_credits'
ORDER BY ordinal_position;

-- Check 4: Show current user_credits records
SELECT 'Current Records' as check_type, 
       COUNT(*) as total_records,
       COUNT(DISTINCT user_id) as unique_users
FROM user_credits;

-- Check 5: Test credit check function (safe call)
SELECT 'Credit Function Test' as check_type,
       (can_use_ai_operation(NULL))::jsonb as result;

-- Check 6: Show view exists
SELECT 'View Check' as check_type,
       table_name as view_name,
       'EXISTS' as status
FROM information_schema.views 
WHERE table_name = 'current_subscriptions';

-- Summary
SELECT 'MIGRATION STATUS' as check_type,
       CASE 
         WHEN (
           SELECT COUNT(*) FROM information_schema.tables 
           WHERE table_name IN ('user_credits', 'subscription_events', 'payment_methods')
           AND table_schema = 'public'
         ) = 3 
         AND (
           SELECT COUNT(*) FROM pg_proc p
           JOIN pg_namespace n ON p.pronamespace = n.oid
           WHERE n.nspname = 'public'
           AND p.proname IN ('initialize_user_credits', 'can_use_ai_operation', 'use_ai_credit', 'update_subscription_status')
         ) = 4
         THEN '✅ SUCCESS - All components created'
         ELSE '❌ INCOMPLETE - Some components missing'
       END as result;
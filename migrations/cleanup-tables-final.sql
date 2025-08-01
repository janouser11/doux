-- Final Cleanup: Remove Redundant Tables
-- This script identifies and removes unnecessary tables after webhook fix

-- 1. Show current subscription-related tables
SELECT 
    'CURRENT SUBSCRIPTION ARCHITECTURE:' as info;

SELECT 
    table_name,
    CASE 
        WHEN table_name = 'subscriptions' THEN '✅ KEEP - Stores LemonSqueezy webhook data'
        WHEN table_name = 'user_credits' THEN '✅ KEEP - App reads this for Pro/Free status'
        WHEN table_name = 'subscription_events' THEN '✅ KEEP - Webhook event history'
        WHEN table_name = 'subscriptions_old' THEN '❌ DROP - Old backup, no longer needed'
        WHEN table_name = 'subscriptions_old_backup' THEN '❌ DROP - Old backup, no longer needed'
    END as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name LIKE '%subscription%'
ORDER BY 
    CASE 
        WHEN table_name LIKE '%_old%' THEN 2
        ELSE 1
    END,
    table_name;

-- 2. Drop the redundant tables
DROP TABLE IF EXISTS subscriptions_old CASCADE;
DROP TABLE IF EXISTS subscriptions_old_backup CASCADE;

-- 3. Show remaining tables
SELECT 
    'CLEANED UP ARCHITECTURE:' as info;

SELECT 
    table_name,
    CASE 
        WHEN table_name = 'subscriptions' THEN 'Primary subscription data from LemonSqueezy'
        WHEN table_name = 'user_credits' THEN 'User tier and credits (app reads this)'
        WHEN table_name = 'subscription_events' THEN 'Webhook audit trail'
    END as purpose
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name LIKE '%subscription%'
ORDER BY table_name;

-- 4. Architecture explanation
SELECT '
CURRENT TWO-TABLE ARCHITECTURE:

1. subscriptions table:
   - Source of truth from LemonSqueezy webhooks
   - Contains: subscription_id, customer_id, status, plan_name
   - Updated by: Webhook handler

2. user_credits table:
   - Derived data for app performance
   - Contains: subscription_tier, daily_limit, credits_used
   - Read by: App API endpoints (/api/billing/status, etc.)
   - Updated by: Webhook handler (syncs with subscriptions)

WHY TWO TABLES?
- Separation of concerns (external data vs app logic)
- Performance (user_credits is optimized for frequent reads)
- Flexibility (can add credit features without touching subscription data)

RECOMMENDATION: Keep both tables, they serve different purposes.
' as architecture_notes;
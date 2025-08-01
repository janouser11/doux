-- Analyze Table Usage and Identify Redundancies

-- 1. List all tables and their purpose
SELECT 
    table_name,
    CASE 
        WHEN table_name = 'tenants' THEN 'Multi-tenant user accounts (Google OAuth)'
        WHEN table_name = 'subscriptions' THEN 'LemonSqueezy subscription data (NEW - from webhook)'
        WHEN table_name = 'subscription_events' THEN 'Webhook event history'
        WHEN table_name = 'user_credits' THEN 'User subscription tier & credits (READ BY APP)'
        WHEN table_name = 'subscriptions_old' THEN 'OLD subscriptions table (can be dropped)'
        WHEN table_name = 'tasks' THEN 'User tasks'
        WHEN table_name = 'conversations' THEN 'Chat history'
        WHEN table_name = 'feedback' THEN 'User feedback'
        WHEN table_name = 'task_archive' THEN 'Task operation history for ML'
        WHEN table_name = 'daily_usage_metrics' THEN 'Analytics data'
        ELSE 'Unknown/Other'
    END as purpose,
    CASE
        WHEN table_name IN ('subscriptions_old', 'subscriptions_old_backup') THEN '❌ Can be dropped'
        WHEN table_name IN ('tenants', 'tasks', 'conversations') THEN '✅ Core table'
        WHEN table_name IN ('subscriptions', 'user_credits') THEN '⚠️ Both needed (see notes)'
        ELSE '❓ Review usage'
    END as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY 
    CASE 
        WHEN table_name IN ('tenants', 'tasks', 'conversations') THEN 1
        WHEN table_name IN ('subscriptions', 'user_credits') THEN 2
        ELSE 3
    END,
    table_name;

-- 2. Check for duplicate subscription data
SELECT 
    'subscriptions table' as source,
    COUNT(*) as record_count,
    COUNT(DISTINCT tenant_id) as unique_users
FROM subscriptions
UNION ALL
SELECT 
    'user_credits table' as source,
    COUNT(*) as record_count,
    COUNT(DISTINCT user_id) as unique_users
FROM user_credits
WHERE subscription_id IS NOT NULL;

-- 3. Compare subscription data between tables
SELECT 
    t.email,
    s.tenant_id,
    s.status as subscriptions_status,
    s.plan_name as subscriptions_plan,
    uc.subscription_tier as credits_tier,
    uc.subscription_status as credits_status,
    uc.daily_limit,
    CASE 
        WHEN s.status = 'active' AND uc.subscription_tier != 'pro' THEN '❌ Mismatch - should be pro'
        WHEN s.status != 'active' AND uc.subscription_tier = 'pro' THEN '❌ Mismatch - should be free'
        WHEN s.tenant_id IS NOT NULL AND uc.user_id IS NULL THEN '❌ Missing user_credits record'
        ELSE '✅ Synced'
    END as sync_status
FROM tenants t
LEFT JOIN subscriptions s ON t.id = s.tenant_id
LEFT JOIN user_credits uc ON t.id = uc.user_id
WHERE s.tenant_id IS NOT NULL OR uc.subscription_id IS NOT NULL
ORDER BY sync_status, t.email;

-- 4. Tables that can be safely dropped
SELECT 
    table_name,
    pg_size_pretty(pg_total_relation_size(table_schema||'.'||table_name)) as size
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('subscriptions_old', 'subscriptions_old_backup')
AND table_type = 'BASE TABLE';

-- 5. Recommendation Summary
SELECT '
RECOMMENDATIONS:

1. TABLES TO KEEP:
   - tenants: Core user accounts
   - subscriptions: LemonSqueezy webhook data
   - user_credits: App reads this for Pro status
   - subscription_events: Webhook history
   - tasks, conversations, feedback: Core app data

2. TABLES TO DROP:
   - subscriptions_old
   - subscriptions_old_backup

3. DATA SYNC NEEDED:
   - Webhook should update BOTH subscriptions AND user_credits
   - subscriptions: Stores raw LemonSqueezy data
   - user_credits: Stores tier/limit for app to read

4. PROPER ARCHITECTURE:
   - subscriptions = source of truth from LemonSqueezy
   - user_credits = derived data for app performance
   - Webhook updates both in a transaction
' as recommendations;
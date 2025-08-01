-- Cleanup Redundant Tables
-- Run this after verifying your data is properly migrated

-- 1. First, verify what tables we're about to drop
SELECT 
    table_name,
    pg_size_pretty(pg_total_relation_size(table_schema||'.'||table_name)) as size,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t
WHERE table_schema = 'public'
AND table_name IN ('subscriptions_old', 'subscriptions_old_backup')
AND table_type = 'BASE TABLE';

-- 2. Optional: Backup data before dropping (uncomment if needed)
-- CREATE TABLE subscriptions_archive AS SELECT * FROM subscriptions_old;

-- 3. Drop redundant tables
DROP TABLE IF EXISTS subscriptions_old CASCADE;
DROP TABLE IF EXISTS subscriptions_old_backup CASCADE;

-- 4. Verify current table structure
SELECT 
    'Current Subscription Tables:' as info
UNION ALL
SELECT 
    '- subscriptions: Stores LemonSqueezy webhook data (source of truth)'
UNION ALL
SELECT 
    '- user_credits: Stores tier/limit for app to read (derived data)'
UNION ALL
SELECT 
    '- subscription_events: Webhook event history for debugging';

-- 5. Check data consistency between tables
SELECT 
    'Data Consistency Check:' as check_type,
    COUNT(*) as count
FROM subscriptions s
JOIN user_credits uc ON s.tenant_id = uc.user_id
WHERE 
    (s.status = 'active' AND uc.subscription_tier = 'pro')
    OR (s.status != 'active' AND uc.subscription_tier = 'free')
UNION ALL
SELECT 
    'Mismatched Records:' as check_type,
    COUNT(*) as count
FROM subscriptions s
JOIN user_credits uc ON s.tenant_id = uc.user_id
WHERE 
    (s.status = 'active' AND uc.subscription_tier != 'pro')
    OR (s.status != 'active' AND uc.subscription_tier = 'pro');

-- 6. Final table summary
SELECT 
    table_name,
    pg_size_pretty(pg_total_relation_size(table_schema||'.'||table_name)) as size
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name LIKE '%subscription%'
ORDER BY table_name;
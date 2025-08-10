-- Check for Orphaned Records Before Final Migration

-- 1. Find user_credits records that don't have a matching tenant
SELECT 
    'Orphaned user_credits records (no matching tenant):' as issue;

SELECT 
    uc.user_id,
    uc.subscription_tier,
    uc.daily_limit,
    uc.credits_used,
    uc.created_at
FROM user_credits uc
WHERE NOT EXISTS (
    SELECT 1 FROM tenants t WHERE t.id = uc.user_id
)
ORDER BY uc.created_at DESC;

-- 2. Find subscriptions records that don't have a matching tenant
SELECT 
    'Orphaned subscriptions records (no matching tenant):' as issue;

SELECT 
    s.tenant_id,
    s.status,
    s.subscription_tier,
    s.created_at
FROM subscriptions s
WHERE NOT EXISTS (
    SELECT 1 FROM tenants t WHERE t.id = s.tenant_id
)
ORDER BY s.created_at DESC;

-- 3. Summary counts
SELECT 
    'Summary:' as info;

SELECT 
    'Total tenants' as metric,
    COUNT(*) as count
FROM tenants
UNION ALL
SELECT 
    'Total user_credits records' as metric,
    COUNT(*) as count
FROM user_credits
UNION ALL
SELECT 
    'Orphaned user_credits (no tenant)' as metric,
    COUNT(*) as count
FROM user_credits uc
WHERE NOT EXISTS (
    SELECT 1 FROM tenants t WHERE t.id = uc.user_id
)
UNION ALL
SELECT 
    'Total subscriptions records' as metric,
    COUNT(*) as count
FROM subscriptions
UNION ALL
SELECT 
    'Orphaned subscriptions (no tenant)' as metric,
    COUNT(*) as count
FROM subscriptions s
WHERE NOT EXISTS (
    SELECT 1 FROM tenants t WHERE t.id = s.tenant_id
);

-- 4. Clean up orphaned records (uncomment to execute)
/*
-- Delete orphaned user_credits records
DELETE FROM user_credits
WHERE user_id NOT IN (SELECT id FROM tenants);

-- Delete orphaned subscriptions records
DELETE FROM subscriptions
WHERE tenant_id NOT IN (SELECT id FROM tenants);
*/
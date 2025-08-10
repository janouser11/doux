-- Comprehensive Cleanup of All Orphaned Records

-- 1. Find ALL tables that reference user_credits
SELECT 
    'All tables with foreign keys to user_credits:' as info;

SELECT DISTINCT
    tc.table_name AS referencing_table,
    tc.constraint_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND ccu.table_name = 'user_credits'
ORDER BY tc.table_name;

-- 2. Check each referencing table for orphaned records
SELECT 'Checking all tables for orphaned records...' as status;

-- Check upgrade_tokens
SELECT 
    'upgrade_tokens' as table_name,
    COUNT(*) as total_records,
    COUNT(CASE WHEN t.id IS NULL THEN 1 END) as orphaned_records
FROM upgrade_tokens ut
LEFT JOIN tenants t ON ut.user_id = t.id

UNION ALL

-- Check upgrade_rate_limits
SELECT 
    'upgrade_rate_limits' as table_name,
    COUNT(*) as total_records,
    COUNT(CASE WHEN t.id IS NULL THEN 1 END) as orphaned_records
FROM upgrade_rate_limits url
LEFT JOIN tenants t ON url.user_id = t.id

UNION ALL

-- Check user_credits
SELECT 
    'user_credits' as table_name,
    COUNT(*) as total_records,
    COUNT(CASE WHEN t.id IS NULL THEN 1 END) as orphaned_records
FROM user_credits uc
LEFT JOIN tenants t ON uc.user_id = t.id;

-- 3. Delete all orphaned records in the correct order
-- Run these commands to clean up:

-- First, delete from tables that reference user_credits
DELETE FROM upgrade_tokens
WHERE user_id NOT IN (SELECT id FROM tenants);

DELETE FROM upgrade_rate_limits
WHERE user_id NOT IN (SELECT id FROM tenants);

-- You might also have other tables - check the first query results
-- Add more DELETE statements here if needed

-- Finally, delete from user_credits
DELETE FROM user_credits
WHERE user_id NOT IN (SELECT id FROM tenants);

-- 4. Verify cleanup
SELECT 'After cleanup - remaining records:' as status;

SELECT 
    'upgrade_tokens' as table_name, COUNT(*) as count
FROM upgrade_tokens
WHERE user_id IN (SELECT id FROM tenants)
UNION ALL
SELECT 
    'upgrade_rate_limits' as table_name, COUNT(*) as count
FROM upgrade_rate_limits
WHERE user_id IN (SELECT id FROM tenants)
UNION ALL
SELECT 
    'user_credits' as table_name, COUNT(*) as count
FROM user_credits
WHERE user_id IN (SELECT id FROM tenants);
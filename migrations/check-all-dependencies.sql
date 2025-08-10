-- Check All Dependencies on user_credits Table

-- 1. Find all foreign key constraints referencing user_credits
SELECT 
    'Foreign keys referencing user_credits:' as info;

SELECT
    tc.constraint_name,
    tc.table_name AS referencing_table,
    kcu.column_name AS referencing_column,
    ccu.table_name AS referenced_table,
    ccu.column_name AS referenced_column
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND ccu.table_name = 'user_credits';

-- 2. Check data in upgrade_tokens table
SELECT 
    'Data in upgrade_tokens table:' as info;

SELECT 
    ut.id,
    ut.user_id,
    ut.token,
    ut.created_at,
    ut.used_at,
    CASE WHEN t.id IS NULL THEN 'No matching tenant' ELSE 'Has tenant' END as tenant_status
FROM upgrade_tokens ut
LEFT JOIN tenants t ON ut.user_id = t.id
ORDER BY ut.created_at DESC;

-- 3. Count orphaned upgrade_tokens
SELECT 
    'Orphaned upgrade_tokens (no matching tenant):' as info,
    COUNT(*) as count
FROM upgrade_tokens ut
WHERE NOT EXISTS (
    SELECT 1 FROM tenants t WHERE t.id = ut.user_id
);

-- 4. Safe cleanup approach - CASCADE delete orphaned records
-- This will delete from upgrade_tokens first, then user_credits
/*
-- First, delete orphaned upgrade_tokens
DELETE FROM upgrade_tokens
WHERE user_id NOT IN (SELECT id FROM tenants);

-- Then, delete orphaned user_credits
DELETE FROM user_credits
WHERE user_id NOT IN (SELECT id FROM tenants);
*/

-- 5. Alternative: Drop the foreign key constraint first
/*
ALTER TABLE upgrade_tokens 
DROP CONSTRAINT IF EXISTS upgrade_tokens_user_id_fkey;

-- Then you can delete user_credits records
DELETE FROM user_credits
WHERE user_id NOT IN (SELECT id FROM tenants);

-- Optionally recreate the constraint pointing to subscriptions instead
ALTER TABLE upgrade_tokens
ADD CONSTRAINT upgrade_tokens_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES subscriptions(tenant_id) ON DELETE CASCADE;
*/
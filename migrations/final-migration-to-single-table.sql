-- Final Migration: Complete Consolidation to Single Subscriptions Table
-- Run this AFTER deploying code changes and verifying the app works

-- Step 1: Final data sync from user_credits to subscriptions
UPDATE subscriptions s
SET 
    credits_used = COALESCE(uc.credits_used, s.credits_used, 0),
    credits_reset_at = COALESCE(uc.credits_reset_at, s.credits_reset_at, NOW() + INTERVAL '24 hours')
FROM user_credits uc
WHERE s.tenant_id = uc.user_id
  AND uc.updated_at > s.updated_at; -- Only update if user_credits is newer

-- Step 2: Insert any missing subscriptions from user_credits
INSERT INTO subscriptions (
    tenant_id,
    subscription_tier,
    status,
    daily_limit,
    credits_used,
    credits_reset_at,
    created_at,
    updated_at
)
SELECT 
    uc.user_id as tenant_id,
    uc.subscription_tier,
    COALESCE(uc.subscription_status, uc.subscription_tier) as status,
    uc.daily_limit,
    uc.credits_used,
    uc.credits_reset_at,
    uc.created_at,
    uc.updated_at
FROM user_credits uc
WHERE NOT EXISTS (
    SELECT 1 FROM subscriptions s WHERE s.tenant_id = uc.user_id
);

-- Step 3: Verify data integrity
DO $$
DECLARE
    orphaned_count INTEGER;
    mismatch_count INTEGER;
BEGIN
    -- Check for orphaned user_credits records
    SELECT COUNT(*) INTO orphaned_count
    FROM user_credits uc
    WHERE NOT EXISTS (
        SELECT 1 FROM subscriptions s WHERE s.tenant_id = uc.user_id
    );
    
    IF orphaned_count > 0 THEN
        RAISE WARNING 'Found % orphaned user_credits records', orphaned_count;
    END IF;
    
    -- Check for data mismatches
    SELECT COUNT(*) INTO mismatch_count
    FROM user_credits uc
    JOIN subscriptions s ON s.tenant_id = uc.user_id
    WHERE (uc.subscription_tier = 'pro' AND s.status != 'active')
       OR (uc.subscription_tier = 'free' AND s.status = 'active');
    
    IF mismatch_count > 0 THEN
        RAISE WARNING 'Found % subscription tier mismatches', mismatch_count;
    END IF;
END $$;

-- Step 4: Create backup of user_credits before dropping
CREATE TABLE IF NOT EXISTS user_credits_final_backup AS 
SELECT * FROM user_credits;

-- Step 5: Drop foreign key constraints that reference user_credits
DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    FOR constraint_record IN
        SELECT 
            tc.constraint_name,
            tc.table_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND ccu.table_name = 'user_credits'
    LOOP
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I',
            constraint_record.table_name,
            constraint_record.constraint_name);
        RAISE NOTICE 'Dropped constraint % on table %',
            constraint_record.constraint_name,
            constraint_record.table_name;
    END LOOP;
END $$;

-- Step 6: Drop the user_credits table
DROP TABLE IF EXISTS user_credits CASCADE;

-- Step 7: Drop other redundant tables
DROP TABLE IF EXISTS subscriptions_old CASCADE;
DROP TABLE IF EXISTS subscriptions_old_backup CASCADE;

-- Step 8: Final verification
SELECT 'Migration Complete!' as status;

SELECT 
    'Subscriptions Table Summary:' as info;

SELECT 
    COUNT(*) as total_users,
    COUNT(CASE WHEN subscription_tier = 'pro' THEN 1 END) as pro_users,
    COUNT(CASE WHEN subscription_tier = 'free' THEN 1 END) as free_users,
    COUNT(CASE WHEN credits_used > 0 THEN 1 END) as active_today
FROM subscriptions;

-- Step 9: List remaining tables
SELECT 
    'Remaining Tables:' as info;

SELECT 
    table_name,
    pg_size_pretty(pg_total_relation_size(table_schema||'.'||table_name)) as size
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;
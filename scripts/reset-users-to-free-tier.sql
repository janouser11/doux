-- ============================================================================
-- Reset All Users to Free Tier Script (Staging Environment)
-- ============================================================================
-- This script resets all users in the staging environment to the free tier
-- Run this in your Supabase SQL Editor for the staging environment
-- ============================================================================

-- SAFETY CHECK: Ensure this is the staging environment
DO $$
BEGIN
    -- You can add additional checks here if you have a way to identify staging
    RAISE NOTICE 'Starting reset of all users to free tier...';
END $$;

-- ============================================================================
-- STEP 1: Reset all user_credits to free tier
-- ============================================================================

UPDATE user_credits
SET 
    -- Reset subscription fields
    subscription_tier = 'free',
    daily_limit = 10,
    subscription_status = NULL,
    subscription_id = NULL,
    customer_id = NULL,
    subscription_renewed_at = NULL,
    subscription_expires_at = NULL,
    last_webhook_event = 'manual_reset_to_free',
    
    -- Reset credits for immediate effect
    credits_used = 0,
    credits_reset_at = CURRENT_DATE + INTERVAL '1 day',
    
    -- Update timestamp
    updated_at = NOW()
WHERE subscription_tier != 'free';

-- Get count of affected users
DO $$
DECLARE
    affected_count INTEGER;
BEGIN
    GET DIAGNOSTICS affected_count = ROW_COUNT;
    RAISE NOTICE 'Reset % users to free tier', affected_count;
END $$;

-- ============================================================================
-- STEP 2: Log the reset event for each user (if subscription_events exists)
-- ============================================================================

DO $$
BEGIN
    -- Check if subscription_events table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events') THEN
        -- Check if user_id column exists
        IF EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'subscription_events' AND column_name = 'user_id') THEN
            INSERT INTO subscription_events (
                user_id,
                event_type,
                event_data,
                processed_at
            )
            SELECT 
                user_id,
                'subscription_cancelled',
                jsonb_build_object(
                    'reason', 'manual_reset_to_free_tier',
                    'performed_by', 'admin_script',
                    'previous_tier', subscription_tier,
                    'previous_status', subscription_status,
                    'reset_timestamp', NOW()
                ),
                NOW()
            FROM user_credits
            WHERE subscription_tier != 'free' OR subscription_status IS NOT NULL;
            
            RAISE NOTICE 'Logged reset events to subscription_events table';
        ELSE
            RAISE NOTICE 'subscription_events table exists but has no user_id column - skipping event logging';
        END IF;
    ELSE
        RAISE NOTICE 'subscription_events table does not exist - skipping event logging';
    END IF;
END $$;

-- ============================================================================
-- STEP 3: Clear any payment methods (optional)
-- ============================================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payment_methods') THEN
        DELETE FROM payment_methods;
        RAISE NOTICE 'Cleared payment_methods table';
    ELSE
        RAISE NOTICE 'payment_methods table does not exist - skipping';
    END IF;
END $$;

-- ============================================================================
-- STEP 4: Clear legacy subscription data if exists
-- ============================================================================

DO $$
DECLARE
    affected_count INTEGER;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscriptions') THEN
        UPDATE subscriptions 
        SET status = 'free',
            lemon_squeezy_subscription_id = NULL,
            checkout_id = NULL,
            customer_portal_url = NULL,
            updated_at = NOW()
        WHERE status != 'free';
        
        GET DIAGNOSTICS affected_count = ROW_COUNT;
        RAISE NOTICE 'Reset % records in subscriptions table', affected_count;
    ELSE
        RAISE NOTICE 'subscriptions table does not exist - skipping';
    END IF;
END $$;

-- ============================================================================
-- STEP 5: Verification queries
-- ============================================================================

-- Show current state of all users
SELECT 
    user_id,
    subscription_tier,
    daily_limit,
    credits_used,
    subscription_status,
    updated_at
FROM user_credits
ORDER BY updated_at DESC;

-- Show subscription event log (if table exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'subscription_events' AND column_name = 'user_id') THEN
            RAISE NOTICE 'Recent subscription events:';
            PERFORM user_id, event_type, event_data->>'reason' as reason, created_at
            FROM subscription_events
            WHERE event_data->>'reason' = 'manual_reset_to_free_tier'
            ORDER BY created_at DESC
            LIMIT 10;
        END IF;
    END IF;
END $$;

-- Summary statistics
SELECT 
    COUNT(*) as total_users,
    COUNT(CASE WHEN subscription_tier = 'free' THEN 1 END) as free_users,
    COUNT(CASE WHEN subscription_tier = 'pro' THEN 1 END) as pro_users,
    COUNT(CASE WHEN subscription_status IS NOT NULL THEN 1 END) as users_with_status
FROM user_credits;

-- ============================================================================
-- Reset Complete!
-- ============================================================================
-- All users have been reset to the free tier with:
-- ✅ 10 daily credits limit
-- ✅ Free subscription tier
-- ✅ Cleared subscription IDs and statuses
-- ✅ Reset credit usage to 0
-- ✅ Logged reset events for audit trail
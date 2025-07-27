-- ============================================================================
-- Fix Payment Tables and Views
-- This script safely handles existing objects
-- ============================================================================

-- 1. First, let's see what exists
SELECT 'Checking existing database objects...';

-- Check tables
SELECT 'Tables:' as object_type, table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_credits', 'subscription_events', 'payment_methods');

-- Check views
SELECT 'Views:' as object_type, table_name 
FROM information_schema.views 
WHERE table_schema = 'public' 
AND table_name = 'current_subscriptions';

-- Check current structure of user_credits if it exists
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'user_credits'
ORDER BY ordinal_position;

-- ============================================================================
-- 2. Drop existing view to avoid conflicts
-- ============================================================================
DROP VIEW IF EXISTS current_subscriptions CASCADE;

-- ============================================================================
-- 3. Ensure user_credits table has all required columns
-- ============================================================================

-- Add missing columns to user_credits if they don't exist
DO $$
BEGIN
    -- Check and add subscription_tier
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'subscription_tier') THEN
        ALTER TABLE user_credits ADD COLUMN subscription_tier VARCHAR(20) NOT NULL DEFAULT 'free' 
        CHECK (subscription_tier IN ('free', 'pro'));
    END IF;
    
    -- Check and add daily_limit
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'daily_limit') THEN
        ALTER TABLE user_credits ADD COLUMN daily_limit INTEGER NOT NULL DEFAULT 10;
    END IF;
    
    -- Check and add credits_used
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'credits_used') THEN
        ALTER TABLE user_credits ADD COLUMN credits_used INTEGER NOT NULL DEFAULT 0;
    END IF;
    
    -- Check and add credits_reset_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'credits_reset_at') THEN
        ALTER TABLE user_credits ADD COLUMN credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day');
    END IF;
    
    -- Check and add subscription_status
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'subscription_status') THEN
        ALTER TABLE user_credits ADD COLUMN subscription_status VARCHAR(20) 
        CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'expired'));
    END IF;
    
    -- Check and add subscription_renewed_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'subscription_renewed_at') THEN
        ALTER TABLE user_credits ADD COLUMN subscription_renewed_at TIMESTAMPTZ;
    END IF;
    
    -- Check and add subscription_expires_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'subscription_expires_at') THEN
        ALTER TABLE user_credits ADD COLUMN subscription_expires_at TIMESTAMPTZ;
    END IF;
    
    -- Check and add last_webhook_event
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'last_webhook_event') THEN
        ALTER TABLE user_credits ADD COLUMN last_webhook_event VARCHAR(100);
    END IF;
    
    -- Check and add customer_id
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'customer_id') THEN
        ALTER TABLE user_credits ADD COLUMN customer_id VARCHAR(255);
    END IF;
    
    -- Check and add updated_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_credits' AND column_name = 'updated_at') THEN
        ALTER TABLE user_credits ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    END IF;
END $$;

-- ============================================================================
-- 4. Create or replace payment functions
-- ============================================================================

-- Function to initialize user credits
CREATE OR REPLACE FUNCTION initialize_user_credits(
    p_user_id UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    credit_id UUID;
BEGIN
    INSERT INTO user_credits (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING
    RETURNING id INTO credit_id;
    
    RETURN credit_id;
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can perform AI operation
CREATE OR REPLACE FUNCTION can_use_ai_operation(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    current_credits INTEGER;
    user_daily_limit INTEGER;
    user_subscription_tier VARCHAR(20);
    reset_time TIMESTAMPTZ;
BEGIN
    -- Get user's current credit status
    SELECT 
        credits_used,
        daily_limit,
        subscription_tier,
        credits_reset_at
    INTO 
        current_credits,
        user_daily_limit,
        user_subscription_tier,
        reset_time
    FROM user_credits
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
    
    -- If no record exists, create one
    IF NOT FOUND THEN
        PERFORM initialize_user_credits(p_user_id);
        current_credits := 0;
        user_daily_limit := 10;
        user_subscription_tier := 'free';
        reset_time := CURRENT_DATE + INTERVAL '1 day';
    END IF;
    
    -- Check if credits need to be reset
    IF reset_time <= NOW() THEN
        UPDATE user_credits
        SET credits_used = 0,
            credits_reset_at = CURRENT_DATE + INTERVAL '1 day'
        WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
        current_credits := 0;
    END IF;
    
    RETURN json_build_object(
        'can_use_ai', current_credits < user_daily_limit,
        'credits_used', current_credits,
        'daily_limit', user_daily_limit,
        'subscription_tier', user_subscription_tier,
        'reset_at', reset_time,
        'remaining', user_daily_limit - current_credits
    );
END;
$$ LANGUAGE plpgsql;

-- Function to use a credit
CREATE OR REPLACE FUNCTION use_ai_credit(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    check_result JSON;
    new_credits INTEGER;
BEGIN
    -- First check if user can use AI
    check_result := can_use_ai_operation(p_user_id);
    
    IF NOT (check_result->>'can_use_ai')::BOOLEAN THEN
        RETURN check_result;
    END IF;
    
    -- Increment credits used
    UPDATE user_credits
    SET credits_used = credits_used + 1,
        updated_at = NOW()
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id
    RETURNING credits_used INTO new_credits;
    
    -- Return updated status
    RETURN can_use_ai_operation(p_user_id);
END;
$$ LANGUAGE plpgsql;

-- Function to update subscription status from webhook
CREATE OR REPLACE FUNCTION update_subscription_status(
    p_user_id UUID,
    p_subscription_id VARCHAR(255),
    p_customer_id VARCHAR(255),
    p_status VARCHAR(20),
    p_event_type VARCHAR(50),
    p_event_data JSONB,
    p_renewed_at TIMESTAMPTZ DEFAULT NULL,
    p_expires_at TIMESTAMPTZ DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    -- Update user_credits
    UPDATE user_credits
    SET 
        subscription_id = p_subscription_id,
        customer_id = p_customer_id,
        subscription_status = p_status,
        subscription_tier = CASE 
            WHEN p_status IN ('active', 'past_due') THEN 'pro'
            ELSE 'free'
        END,
        daily_limit = CASE 
            WHEN p_status IN ('active', 'past_due') THEN 100
            ELSE 10
        END,
        subscription_renewed_at = COALESCE(p_renewed_at, subscription_renewed_at),
        subscription_expires_at = COALESCE(p_expires_at, subscription_expires_at),
        last_webhook_event = p_event_type,
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    -- Record the event
    INSERT INTO subscription_events (
        user_id,
        event_type,
        event_data,
        processed_at
    ) VALUES (
        p_user_id,
        p_event_type,
        p_event_data,
        NOW()
    );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 5. Create the view with correct structure
-- ============================================================================
CREATE OR REPLACE VIEW current_subscriptions AS
SELECT 
    uc.user_id,
    uc.subscription_tier,
    uc.subscription_status,
    uc.daily_limit,
    uc.credits_used,
    uc.credits_reset_at,
    uc.subscription_expires_at,
    CASE 
        WHEN uc.subscription_status = 'active' THEN 'Active'
        WHEN uc.subscription_status = 'past_due' THEN 'Past Due'
        WHEN uc.subscription_status = 'cancelled' THEN 'Cancelled'
        WHEN uc.subscription_status = 'expired' THEN 'Expired'
        ELSE 'Free Tier'
    END as display_status
FROM user_credits uc;

-- ============================================================================
-- 6. Initialize credits for users if needed
-- ============================================================================
DO $$
DECLARE
    user_count INTEGER;
BEGIN
    -- Check if we already have user credit records
    SELECT COUNT(*) INTO user_count FROM user_credits;
    
    IF user_count = 0 THEN
        -- Check if we have a tenants table (multi-tenant mode)
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
            -- Initialize credits for all existing tenants
            INSERT INTO user_credits (user_id)
            SELECT id FROM tenants
            ON CONFLICT (user_id) DO NOTHING;
            RAISE NOTICE 'Initialized credits for existing tenants';
        ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
            -- Initialize credits for all existing users
            INSERT INTO user_credits (user_id)
            SELECT id FROM users
            ON CONFLICT (user_id) DO NOTHING;
            RAISE NOTICE 'Initialized credits for existing users';
        ELSE
            -- Single-user mode - create one record with NULL user_id
            INSERT INTO user_credits (user_id)
            VALUES (NULL)
            ON CONFLICT (user_id) DO NOTHING;
            RAISE NOTICE 'Initialized credits for single-user mode';
        END IF;
    ELSE
        RAISE NOTICE 'User credit records already exist';
    END IF;
END $$;

-- ============================================================================
-- 7. Verify the setup
-- ============================================================================

-- Show final structure of user_credits table
SELECT '=== Final user_credits structure ===' as info;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'user_credits'
ORDER BY ordinal_position;

-- Show credit records
SELECT '=== User credit records ===' as info;
SELECT user_id, subscription_tier, daily_limit, credits_used, subscription_status
FROM user_credits
LIMIT 10;

-- Test the functions
SELECT '=== Testing can_use_ai_operation function ===' as info;
SELECT can_use_ai_operation(NULL);

-- Show the view
SELECT '=== Current subscriptions view ===' as info;
SELECT * FROM current_subscriptions LIMIT 5;
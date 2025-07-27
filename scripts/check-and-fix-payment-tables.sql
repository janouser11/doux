-- ============================================================================
-- Check and Fix Payment Tables
-- This script checks which payment tables exist and creates only missing ones
-- ============================================================================

-- First, let's see what payment-related tables already exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_credits', 'subscription_events', 'payment_methods');

-- Check if payment-related functions exist
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('can_use_ai_operation', 'use_ai_credit', 'initialize_user_credits', 'update_subscription_status');

-- ============================================================================
-- SAFE MIGRATION: Only create tables/functions that don't exist
-- ============================================================================

-- 1. Create user_credits table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_credits') THEN
        CREATE TABLE user_credits (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID,
            credits_used INTEGER NOT NULL DEFAULT 0,
            credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day'),
            subscription_tier VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro')),
            daily_limit INTEGER NOT NULL DEFAULT 10,
            subscription_id VARCHAR(255),
            customer_id VARCHAR(255),
            subscription_status VARCHAR(20) CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'expired')),
            subscription_renewed_at TIMESTAMPTZ,
            subscription_expires_at TIMESTAMPTZ,
            last_webhook_event VARCHAR(100),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE(user_id)
        );
        
        CREATE INDEX idx_user_credits_user_id ON user_credits(user_id);
        CREATE INDEX idx_user_credits_subscription_status ON user_credits(subscription_status);
        CREATE INDEX idx_user_credits_credits_reset_at ON user_credits(credits_reset_at);
        
        RAISE NOTICE 'Created user_credits table';
    ELSE
        RAISE NOTICE 'user_credits table already exists';
    END IF;
END $$;

-- 2. Create subscription_events table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events') THEN
        CREATE TABLE subscription_events (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID,
            event_type VARCHAR(50) NOT NULL,
            event_data JSONB NOT NULL,
            processed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CHECK (event_type IN (
                'subscription_created', 
                'subscription_updated', 
                'subscription_cancelled',
                'subscription_resumed',
                'subscription_expired',
                'subscription_payment_success',
                'subscription_payment_failed'
            ))
        );
        
        CREATE INDEX idx_subscription_events_user_id ON subscription_events(user_id);
        CREATE INDEX idx_subscription_events_event_type ON subscription_events(event_type);
        CREATE INDEX idx_subscription_events_created_at ON subscription_events(created_at DESC);
        
        RAISE NOTICE 'Created subscription_events table';
    ELSE
        RAISE NOTICE 'subscription_events table already exists';
    END IF;
END $$;

-- 3. Create payment_methods table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payment_methods') THEN
        CREATE TABLE payment_methods (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID,
            card_brand VARCHAR(20),
            card_last_four VARCHAR(4),
            is_default BOOLEAN DEFAULT false,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        
        CREATE INDEX idx_payment_methods_user_id ON payment_methods(user_id);
        
        RAISE NOTICE 'Created payment_methods table';
    ELSE
        RAISE NOTICE 'payment_methods table already exists';
    END IF;
END $$;

-- 4. Create or replace payment functions
-- These use CREATE OR REPLACE so they're safe to run multiple times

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

-- 5. Enable Row Level Security on payment tables
ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;

-- 6. Create RLS policies (allow all for now - adjust based on your auth setup)
DO $$
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Allow all operations on user_credits" ON user_credits;
    DROP POLICY IF EXISTS "Allow all operations on subscription_events" ON subscription_events;
    DROP POLICY IF EXISTS "Allow all operations on payment_methods" ON payment_methods;
    
    -- Create new policies
    CREATE POLICY "Allow all operations on user_credits" ON user_credits FOR ALL USING (true);
    CREATE POLICY "Allow all operations on subscription_events" ON subscription_events FOR ALL USING (true);
    CREATE POLICY "Allow all operations on payment_methods" ON payment_methods FOR ALL USING (true);
END $$;

-- 7. Create triggers for updated_at if they don't exist
DO $$
BEGIN
    -- Check if update_updated_at_column function exists
    IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $func$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $func$ LANGUAGE plpgsql;
    END IF;
    
    -- Create triggers
    DROP TRIGGER IF EXISTS update_user_credits_updated_at ON user_credits;
    CREATE TRIGGER update_user_credits_updated_at 
        BEFORE UPDATE ON user_credits 
        FOR EACH ROW 
        EXECUTE FUNCTION update_updated_at_column();
    
    DROP TRIGGER IF EXISTS update_payment_methods_updated_at ON payment_methods;
    CREATE TRIGGER update_payment_methods_updated_at 
        BEFORE UPDATE ON payment_methods 
        FOR EACH ROW 
        EXECUTE FUNCTION update_updated_at_column();
END $$;

-- 8. Initialize credits for existing users (multi-tenant aware)
DO $$
BEGIN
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
END $$;

-- 9. Create helper view for current subscriptions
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
-- Verification: Check final state
-- ============================================================================

-- Show all payment tables
SELECT table_name, 
       (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t
WHERE table_schema = 'public' 
AND table_name IN ('user_credits', 'subscription_events', 'payment_methods');

-- Show all payment functions
SELECT routine_name, routine_type
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('can_use_ai_operation', 'use_ai_credit', 'initialize_user_credits', 'update_subscription_status');

-- Check if any users have credit records
SELECT COUNT(*) as user_credit_records FROM user_credits;

-- Show sample credit status
SELECT * FROM user_credits LIMIT 5;
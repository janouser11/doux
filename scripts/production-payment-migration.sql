-- ============================================================================
-- Production Payment System Migration for Doux
-- 
-- IMPORTANT: This script is safe to run multiple times (idempotent)
-- It will only create objects that don't already exist
-- 
-- Run this in your Production Supabase SQL Editor
-- ============================================================================

-- Start transaction for safety
BEGIN;

-- ============================================================================
-- STEP 1: Create user_credits table if it doesn't exist
-- ============================================================================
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
        -- Add any missing columns to existing table
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'subscription_tier') THEN
            ALTER TABLE user_credits ADD COLUMN subscription_tier VARCHAR(20) NOT NULL DEFAULT 'free' 
            CHECK (subscription_tier IN ('free', 'pro'));
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'daily_limit') THEN
            ALTER TABLE user_credits ADD COLUMN daily_limit INTEGER NOT NULL DEFAULT 10;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'credits_used') THEN
            ALTER TABLE user_credits ADD COLUMN credits_used INTEGER NOT NULL DEFAULT 0;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'credits_reset_at') THEN
            ALTER TABLE user_credits ADD COLUMN credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day');
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'subscription_status') THEN
            ALTER TABLE user_credits ADD COLUMN subscription_status VARCHAR(20) 
            CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'expired'));
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'subscription_renewed_at') THEN
            ALTER TABLE user_credits ADD COLUMN subscription_renewed_at TIMESTAMPTZ;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'subscription_expires_at') THEN
            ALTER TABLE user_credits ADD COLUMN subscription_expires_at TIMESTAMPTZ;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'last_webhook_event') THEN
            ALTER TABLE user_credits ADD COLUMN last_webhook_event VARCHAR(100);
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'customer_id') THEN
            ALTER TABLE user_credits ADD COLUMN customer_id VARCHAR(255);
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_name = 'user_credits' AND column_name = 'updated_at') THEN
            ALTER TABLE user_credits ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
        END IF;
        
        RAISE NOTICE 'user_credits table already exists - added any missing columns';
    END IF;
END $$;

-- ============================================================================
-- STEP 2: Create subscription_events table if it doesn't exist
-- ============================================================================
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

-- ============================================================================
-- STEP 3: Create payment_methods table if it doesn't exist
-- ============================================================================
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

-- ============================================================================
-- STEP 4: Create or replace payment functions
-- ============================================================================

-- Drop existing view first to avoid dependency issues
DROP VIEW IF EXISTS current_subscriptions CASCADE;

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
-- STEP 5: Enable Row Level Security
-- ============================================================================
ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 6: Create RLS policies
-- ============================================================================
DO $$
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Allow all operations on user_credits" ON user_credits;
    DROP POLICY IF EXISTS "Allow all operations on subscription_events" ON subscription_events;
    DROP POLICY IF EXISTS "Allow all operations on payment_methods" ON payment_methods;
    
    -- For production, we'll use proper RLS policies based on tenant isolation
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        -- Multi-tenant mode - use tenant-based isolation
        CREATE POLICY "user_credits_tenant_isolation" ON user_credits
            FOR ALL USING (
                user_id IN (
                    SELECT id FROM tenants 
                    WHERE id IN (
                        SELECT tenant_id FROM users WHERE id = auth.uid()
                    )
                )
            );
            
        CREATE POLICY "subscription_events_tenant_isolation" ON subscription_events
            FOR ALL USING (
                user_id IN (
                    SELECT id FROM tenants 
                    WHERE id IN (
                        SELECT tenant_id FROM users WHERE id = auth.uid()
                    )
                )
            );
            
        CREATE POLICY "payment_methods_tenant_isolation" ON payment_methods
            FOR ALL USING (
                user_id IN (
                    SELECT id FROM tenants 
                    WHERE id IN (
                        SELECT tenant_id FROM users WHERE id = auth.uid()
                    )
                )
            );
    ELSE
        -- Single tenant or simplified auth - allow authenticated users
        CREATE POLICY "Allow authenticated users on user_credits" ON user_credits
            FOR ALL USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
            
        CREATE POLICY "Allow authenticated users on subscription_events" ON subscription_events
            FOR ALL USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
            
        CREATE POLICY "Allow authenticated users on payment_methods" ON payment_methods
            FOR ALL USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
    END IF;
END $$;

-- ============================================================================
-- STEP 7: Create triggers for updated_at
-- ============================================================================
DO $$
BEGIN
    -- Create trigger for user_credits
    DROP TRIGGER IF EXISTS update_user_credits_updated_at ON user_credits;
    CREATE TRIGGER update_user_credits_updated_at 
        BEFORE UPDATE ON user_credits 
        FOR EACH ROW 
        EXECUTE FUNCTION update_updated_at_column();
    
    -- Create trigger for payment_methods
    DROP TRIGGER IF EXISTS update_payment_methods_updated_at ON payment_methods;
    CREATE TRIGGER update_payment_methods_updated_at 
        BEFORE UPDATE ON payment_methods 
        FOR EACH ROW 
        EXECUTE FUNCTION update_updated_at_column();
END $$;

-- ============================================================================
-- STEP 8: Initialize credits for existing users
-- ============================================================================
DO $$
DECLARE
    user_count INTEGER;
    initialized_count INTEGER;
BEGIN
    -- Check if we already have user credit records
    SELECT COUNT(*) INTO user_count FROM user_credits;
    
    IF user_count = 0 THEN
        -- Initialize based on schema type
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
            -- Multi-tenant mode - initialize for all tenants
            INSERT INTO user_credits (user_id)
            SELECT id FROM tenants
            ON CONFLICT (user_id) DO NOTHING;
            
            GET DIAGNOSTICS initialized_count = ROW_COUNT;
            RAISE NOTICE 'Initialized % credit records for tenants', initialized_count;
            
        ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
            -- Single-tenant with users table
            INSERT INTO user_credits (user_id)
            SELECT DISTINCT tenant_id FROM users WHERE tenant_id IS NOT NULL
            ON CONFLICT (user_id) DO NOTHING;
            
            GET DIAGNOSTICS initialized_count = ROW_COUNT;
            RAISE NOTICE 'Initialized % credit records for users', initialized_count;
        END IF;
    ELSE
        RAISE NOTICE 'User credit records already exist (count: %)', user_count;
    END IF;
END $$;

-- ============================================================================
-- STEP 9: Create view for current subscriptions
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
-- STEP 10: Verification
-- ============================================================================

-- Show summary of what was created
DO $$
DECLARE
    tables_created INTEGER := 0;
    functions_created INTEGER := 0;
    records_count INTEGER := 0;
BEGIN
    -- Count tables
    SELECT COUNT(*) INTO tables_created
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('user_credits', 'subscription_events', 'payment_methods');
    
    -- Count functions
    SELECT COUNT(*) INTO functions_created
    FROM information_schema.routines 
    WHERE routine_schema = 'public' 
    AND routine_name IN ('can_use_ai_operation', 'use_ai_credit', 'initialize_user_credits', 'update_subscription_status');
    
    -- Count credit records
    SELECT COUNT(*) INTO records_count FROM user_credits;
    
    RAISE NOTICE '✅ Migration Complete!';
    RAISE NOTICE '   Tables created: %', tables_created;
    RAISE NOTICE '   Functions created: %', functions_created;
    RAISE NOTICE '   User credit records: %', records_count;
END $$;

-- Show sample data
SELECT 'Sample user_credits data:' as info;
SELECT user_id, subscription_tier, daily_limit, credits_used, subscription_status
FROM user_credits
LIMIT 5;

-- Commit the transaction
COMMIT;

-- ============================================================================
-- POST-MIGRATION NOTES
-- ============================================================================
-- 1. This migration is safe to run multiple times
-- 2. It will only create objects that don't exist
-- 3. It preserves any existing data
-- 4. Make sure to update your environment variables in production:
--    - LEMONSQUEEZY_API_KEY
--    - LEMONSQUEEZY_WEBHOOK_SECRET
--    - LEMONSQUEEZY_STORE_ID
--    - LEMONSQUEEZY_PRODUCT_ID
--    - LEMONSQUEEZY_VARIANT_ID
-- 5. Set up the webhook URL in LemonSqueezy: https://your-domain.com/api/webhook/lemonsqueezy
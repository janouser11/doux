-- ============================================================================
-- Doux Payment System Migration
-- This migration adds subscription and payment tracking to the existing schema
-- ============================================================================

-- IMPORTANT: Backup your database before running this migration!
-- This migration is designed to work with both single-user and multi-tenant schemas

-- ============================================================================
-- PHASE 1: Check if we're in single-user or multi-tenant mode
-- ============================================================================

-- Create a function to detect schema type
CREATE OR REPLACE FUNCTION detect_schema_type() RETURNS TEXT AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        RETURN 'multi-tenant';
    ELSE
        RETURN 'single-user';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PHASE 2: Create user_credits table (works for both schema types)
-- ============================================================================

-- Drop existing user_credits if it exists (for clean migration)
DROP TABLE IF EXISTS user_credits CASCADE;

-- Create user_credits table
CREATE TABLE user_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- User identification (flexible for both schemas)
    user_id UUID, -- Will be NULL for single-user, tenant_id for multi-tenant
    
    -- Credit tracking
    credits_used INTEGER NOT NULL DEFAULT 0,
    credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day'),
    
    -- Subscription fields
    subscription_tier VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro')),
    daily_limit INTEGER NOT NULL DEFAULT 10,
    subscription_id VARCHAR(255),
    customer_id VARCHAR(255),
    subscription_status VARCHAR(20) CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'expired')),
    subscription_renewed_at TIMESTAMPTZ,
    subscription_expires_at TIMESTAMPTZ,
    last_webhook_event VARCHAR(100),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id) -- One credit record per user/tenant
);

-- Create indexes
CREATE INDEX idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX idx_user_credits_subscription_status ON user_credits(subscription_status);
CREATE INDEX idx_user_credits_credits_reset_at ON user_credits(credits_reset_at);

-- ============================================================================
-- PHASE 3: Create subscription_events table
-- ============================================================================

CREATE TABLE subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- References user_id from user_credits
    event_type VARCHAR(50) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Indexes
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

-- Create indexes
CREATE INDEX idx_subscription_events_user_id ON subscription_events(user_id);
CREATE INDEX idx_subscription_events_event_type ON subscription_events(event_type);
CREATE INDEX idx_subscription_events_created_at ON subscription_events(created_at DESC);

-- ============================================================================
-- PHASE 4: Create payment_methods table
-- ============================================================================

CREATE TABLE payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- References user_id from user_credits
    card_brand VARCHAR(20),
    card_last_four VARCHAR(4),
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_payment_methods_user_id ON payment_methods(user_id);

-- ============================================================================
-- PHASE 5: Update functions for credit management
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
-- PHASE 6: Add triggers for automatic timestamps
-- ============================================================================

-- Update trigger for user_credits
CREATE TRIGGER update_user_credits_updated_at 
    BEFORE UPDATE ON user_credits 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Update trigger for payment_methods
CREATE TRIGGER update_payment_methods_updated_at 
    BEFORE UPDATE ON payment_methods 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- PHASE 7: Enable Row Level Security (if in multi-tenant mode)
-- ============================================================================

DO $$
BEGIN
    IF detect_schema_type() = 'multi-tenant' THEN
        -- Enable RLS
        ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
        ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
        ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
        
        -- Create RLS policies for multi-tenant
        EXECUTE 'CREATE POLICY user_credits_isolation ON user_credits
            FOR ALL USING (user_id IN (
                SELECT id FROM tenants WHERE auth.uid()::text = google_id
            ))';
            
        EXECUTE 'CREATE POLICY subscription_events_isolation ON subscription_events
            FOR ALL USING (user_id IN (
                SELECT id FROM tenants WHERE auth.uid()::text = google_id
            ))';
            
        EXECUTE 'CREATE POLICY payment_methods_isolation ON payment_methods
            FOR ALL USING (user_id IN (
                SELECT id FROM tenants WHERE auth.uid()::text = google_id
            ))';
    ELSE
        -- For single-user, allow all operations
        ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
        ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
        ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Allow all operations on user_credits" ON user_credits FOR ALL USING (true);
        CREATE POLICY "Allow all operations on subscription_events" ON subscription_events FOR ALL USING (true);
        CREATE POLICY "Allow all operations on payment_methods" ON payment_methods FOR ALL USING (true);
    END IF;
END $$;

-- ============================================================================
-- PHASE 8: Initialize data
-- ============================================================================

-- Initialize credits for existing users (if any)
DO $$
BEGIN
    IF detect_schema_type() = 'multi-tenant' THEN
        -- Initialize credits for all existing tenants
        INSERT INTO user_credits (user_id)
        SELECT id FROM tenants
        ON CONFLICT (user_id) DO NOTHING;
    ELSE
        -- Initialize single credit record for single-user mode
        INSERT INTO user_credits (user_id)
        VALUES (NULL)
        ON CONFLICT (user_id) DO NOTHING;
    END IF;
END $$;

-- ============================================================================
-- PHASE 9: Create helper views
-- ============================================================================

-- View for current subscription status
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
-- Migration Complete!
-- ============================================================================

-- Summary:
-- ✅ Created user_credits table with subscription fields
-- ✅ Created subscription_events table for webhook history
-- ✅ Created payment_methods table for payment info
-- ✅ Added credit management functions
-- ✅ Added subscription update functions
-- ✅ Configured RLS for both single and multi-tenant modes
-- ✅ Initialized credit records for existing users

-- Cleanup
DROP FUNCTION IF EXISTS detect_schema_type();

-- Next steps:
-- 1. Configure LemonSqueezy environment variables
-- 2. Implement webhook endpoint
-- 3. Update API routes to check credits
-- 4. Add UI components for subscription management
-- Update Database Functions to Use Subscriptions Table
-- This migration updates all RPC functions to use the consolidated subscriptions table

-- Drop existing functions first to avoid return type conflicts
DROP FUNCTION IF EXISTS can_use_ai_operation(UUID);
DROP FUNCTION IF EXISTS use_ai_credit(UUID);
DROP FUNCTION IF EXISTS get_subscription_for_billing(UUID);

-- 1. Create can_use_ai_operation function
CREATE FUNCTION can_use_ai_operation(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    current_credits INTEGER;
    user_daily_limit INTEGER;
    user_subscription_tier VARCHAR(20);
    reset_time TIMESTAMPTZ;
BEGIN
    -- Get user's current credit status from subscriptions table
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
    FROM subscriptions
    WHERE tenant_id = p_user_id;
    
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
        UPDATE subscriptions
        SET 
            credits_used = 0,
            credits_reset_at = CURRENT_DATE + INTERVAL '1 day'
        WHERE tenant_id = p_user_id;
        
        current_credits := 0;
        reset_time := CURRENT_DATE + INTERVAL '1 day';
    END IF;
    
    -- Return status as JSON
    RETURN json_build_object(
        'can_use_ai', current_credits < user_daily_limit,
        'credits_used', current_credits,
        'daily_limit', user_daily_limit,
        'subscription_tier', user_subscription_tier,
        'reset_at', reset_time,
        'remaining', user_daily_limit - current_credits
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create use_ai_credit function
CREATE FUNCTION use_ai_credit(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    current_credits INTEGER;
    user_daily_limit INTEGER;
    user_subscription_tier VARCHAR(20);
    reset_time TIMESTAMPTZ;
BEGIN
    -- First check if user can use AI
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
    FROM subscriptions
    WHERE tenant_id = p_user_id;
    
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
        UPDATE subscriptions
        SET 
            credits_used = 0,
            credits_reset_at = CURRENT_DATE + INTERVAL '1 day'
        WHERE tenant_id = p_user_id
        RETURNING credits_used, credits_reset_at INTO current_credits, reset_time;
    END IF;
    
    -- Check if user has credits available
    IF current_credits >= user_daily_limit THEN
        -- Return status without incrementing
        RETURN json_build_object(
            'can_use_ai', false,
            'credits_used', current_credits,
            'daily_limit', user_daily_limit,
            'subscription_tier', user_subscription_tier,
            'reset_at', reset_time,
            'remaining', 0
        );
    END IF;
    
    -- Increment credit usage
    UPDATE subscriptions
    SET credits_used = credits_used + 1
    WHERE tenant_id = p_user_id
    RETURNING credits_used INTO current_credits;
    
    -- Return updated status
    RETURN json_build_object(
        'can_use_ai', current_credits < user_daily_limit,
        'credits_used', current_credits,
        'daily_limit', user_daily_limit,
        'subscription_tier', user_subscription_tier,
        'reset_at', reset_time,
        'remaining', user_daily_limit - current_credits
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Drop and recreate initialize_user_credits function (return type change)
DROP FUNCTION IF EXISTS initialize_user_credits(UUID);

CREATE FUNCTION initialize_user_credits(
    p_user_id UUID DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    -- Insert or update subscription record with initial credits
    INSERT INTO subscriptions (
        tenant_id,
        subscription_tier,
        status,
        daily_limit,
        credits_used,
        credits_reset_at,
        created_at,
        updated_at
    ) VALUES (
        p_user_id,
        'free',
        'free',
        10,
        0,
        CURRENT_DATE + INTERVAL '1 day',
        NOW(),
        NOW()
    )
    ON CONFLICT (tenant_id) DO UPDATE
    SET 
        credits_reset_at = CASE 
            WHEN subscriptions.credits_reset_at IS NULL 
            THEN CURRENT_DATE + INTERVAL '1 day'
            ELSE subscriptions.credits_reset_at
        END,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Create helper function to get subscription for billing endpoints
CREATE FUNCTION get_subscription_for_billing(
    p_tenant_id UUID
) RETURNS TABLE (
    status TEXT,
    subscription_tier TEXT,
    daily_limit INTEGER,
    credits_used INTEGER,
    credits_reset_at TIMESTAMPTZ,
    lemon_squeezy_subscription_id TEXT,
    lemon_squeezy_customer_id TEXT,
    customer_portal_url TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.status,
        s.subscription_tier,
        s.daily_limit,
        s.credits_used,
        s.credits_reset_at,
        s.lemon_squeezy_subscription_id,
        s.lemon_squeezy_customer_id,
        s.customer_portal_url
    FROM subscriptions s
    WHERE s.tenant_id = p_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Grant necessary permissions
GRANT EXECUTE ON FUNCTION can_use_ai_operation(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION use_ai_credit(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION initialize_user_credits(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_subscription_for_billing(UUID) TO authenticated, anon;

-- 6. Verify functions are working
SELECT 'Database functions updated to use subscriptions table' as status;
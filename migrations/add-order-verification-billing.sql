-- Migration: Add order verification support to existing billing system
-- This adds fields needed for order-based verification while keeping webhook support

-- Add checkout_id column to user_credits table if it doesn't exist
ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS checkout_id VARCHAR(255);

-- Add metadata column for storing checkout session data
ALTER TABLE user_credits
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add index for faster checkout_id lookups
CREATE INDEX IF NOT EXISTS idx_user_credits_checkout_id 
ON user_credits(checkout_id) 
WHERE checkout_id IS NOT NULL;

-- Update the daily_limit logic in can_use_ai_operation to prioritize subscription_status
-- This function already exists, so we're replacing it
CREATE OR REPLACE FUNCTION can_use_ai_operation(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    current_credits INTEGER;
    user_daily_limit INTEGER;
    user_subscription_tier VARCHAR(20);
    user_subscription_status VARCHAR(20);
    reset_time TIMESTAMPTZ;
    env_is_staging BOOLEAN;
BEGIN
    -- Get user's current credit status
    SELECT 
        credits_used,
        daily_limit,
        subscription_tier,
        subscription_status,
        credits_reset_at
    INTO 
        current_credits,
        user_daily_limit,
        user_subscription_tier,
        user_subscription_status,
        reset_time
    FROM user_credits
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
    
    -- If no record exists, create one
    IF NOT FOUND THEN
        PERFORM initialize_user_credits(p_user_id);
        current_credits := 0;
        user_subscription_tier := 'free';
        user_subscription_status := NULL;
        reset_time := CURRENT_DATE + INTERVAL '1 day';
        
        -- Determine environment-based default limit
        env_is_staging := COALESCE(
            current_setting('app.environment', true) = 'staging',
            FALSE
        );
        user_daily_limit := CASE WHEN env_is_staging THEN 100 ELSE 10 END;
    END IF;
    
    -- Check if credits need to be reset
    IF reset_time <= NOW() THEN
        UPDATE user_credits
        SET credits_used = 0,
            credits_reset_at = CURRENT_DATE + INTERVAL '1 day',
            updated_at = NOW()
        WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
        current_credits := 0;
        reset_time := CURRENT_DATE + INTERVAL '1 day';
    END IF;
    
    -- Recalculate daily limit based on subscription status
    -- Priority: Active subscription > Environment-based defaults
    IF user_subscription_status IN ('active', 'past_due') THEN
        user_daily_limit := 100;
    ELSIF user_daily_limit IS NULL OR user_subscription_tier = 'free' THEN
        -- Fall back to environment-based limits for free users
        env_is_staging := COALESCE(
            current_setting('app.environment', true) = 'staging',
            FALSE
        );
        user_daily_limit := CASE WHEN env_is_staging THEN 100 ELSE 10 END;
    END IF;
    
    RETURN json_build_object(
        'can_use_ai', current_credits < user_daily_limit,
        'credits_used', current_credits,
        'daily_limit', user_daily_limit,
        'subscription_tier', user_subscription_tier,
        'subscription_status', user_subscription_status,
        'reset_at', reset_time,
        'remaining', user_daily_limit - current_credits
    );
END;
$$ LANGUAGE plpgsql;

-- Function to verify and activate subscription from order
CREATE OR REPLACE FUNCTION verify_and_activate_subscription(
    p_user_id UUID,
    p_order_id VARCHAR(255),
    p_subscription_id VARCHAR(255),
    p_customer_id VARCHAR(255)
) RETURNS JSON AS $$
DECLARE
    existing_sub RECORD;
BEGIN
    -- Check if user already has an active subscription
    SELECT * INTO existing_sub
    FROM user_credits
    WHERE user_id = p_user_id
    AND subscription_status IN ('active', 'past_due');
    
    IF FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'User already has an active subscription',
            'subscription_id', existing_sub.subscription_id
        );
    END IF;
    
    -- Update user to Pro status
    UPDATE user_credits
    SET 
        subscription_tier = 'pro',
        subscription_status = 'active',
        daily_limit = 100,
        subscription_id = p_subscription_id,
        customer_id = p_customer_id,
        checkout_id = p_order_id,
        subscription_renewed_at = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    -- If no row was updated, create a new one
    IF NOT FOUND THEN
        INSERT INTO user_credits (
            user_id,
            subscription_tier,
            subscription_status,
            daily_limit,
            subscription_id,
            customer_id,
            checkout_id,
            subscription_renewed_at
        ) VALUES (
            p_user_id,
            'pro',
            'active',
            100,
            p_subscription_id,
            p_customer_id,
            p_order_id,
            NOW()
        );
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'message', 'Subscription activated successfully',
        'subscription_id', p_subscription_id,
        'daily_limit', 100
    );
END;
$$ LANGUAGE plpgsql;
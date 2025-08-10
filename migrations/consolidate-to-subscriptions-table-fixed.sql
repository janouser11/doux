-- Consolidate to Single Subscriptions Table
-- This migration adds credit tracking to subscriptions and migrates data from user_credits

-- Step 1: Add credit tracking columns to subscriptions table
ALTER TABLE subscriptions 
ADD COLUMN IF NOT EXISTS subscription_tier TEXT DEFAULT 'free',
ADD COLUMN IF NOT EXISTS daily_limit INTEGER DEFAULT 10,
ADD COLUMN IF NOT EXISTS credits_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_reset_at TIMESTAMPTZ;

-- Step 2: Create computed column for subscription_tier based on status
UPDATE subscriptions
SET 
    subscription_tier = CASE 
        WHEN status = 'active' THEN 'pro'
        ELSE 'free'
    END,
    daily_limit = CASE 
        WHEN status = 'active' THEN 100
        ELSE 10
    END;

-- Step 3: Migrate existing credit usage data from user_credits
UPDATE subscriptions s
SET 
    credits_used = uc.credits_used,
    credits_reset_at = uc.credits_reset_at,
    subscription_tier = uc.subscription_tier,
    daily_limit = uc.daily_limit
FROM user_credits uc
WHERE s.tenant_id = uc.user_id;

-- Step 4: Add constraints and indexes (with IF NOT EXISTS handling)
DO $$
BEGIN
    -- Add check_subscription_tier constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_subscription_tier' 
        AND conrelid = 'subscriptions'::regclass
    ) THEN
        ALTER TABLE subscriptions
        ADD CONSTRAINT check_subscription_tier CHECK (subscription_tier IN ('free', 'pro'));
    END IF;
    
    -- Add check_daily_limit constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_daily_limit' 
        AND conrelid = 'subscriptions'::regclass
    ) THEN
        ALTER TABLE subscriptions
        ADD CONSTRAINT check_daily_limit CHECK (daily_limit > 0);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_id ON subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_credits_reset ON subscriptions(credits_reset_at);

-- Step 5: Create or replace function to automatically set tier based on status
CREATE OR REPLACE FUNCTION update_subscription_tier()
RETURNS TRIGGER AS $$
BEGIN
    -- Set tier and limit based on status
    IF NEW.status = 'active' THEN
        NEW.subscription_tier := 'pro';
        NEW.daily_limit := 100;
    ELSE
        NEW.subscription_tier := 'free';
        NEW.daily_limit := 10;
    END IF;
    
    -- Initialize credits_reset_at if not set
    IF NEW.credits_reset_at IS NULL THEN
        NEW.credits_reset_at := NOW() + INTERVAL '24 hours';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 6: Create trigger to maintain tier consistency
DROP TRIGGER IF EXISTS maintain_subscription_tier ON subscriptions;
CREATE TRIGGER maintain_subscription_tier
    BEFORE INSERT OR UPDATE OF status ON subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION update_subscription_tier();

-- Step 7: Create function to reset credits (to be called by cron job or app)
CREATE OR REPLACE FUNCTION reset_expired_credits()
RETURNS void AS $$
BEGIN
    UPDATE subscriptions
    SET 
        credits_used = 0,
        credits_reset_at = NOW() + INTERVAL '24 hours'
    WHERE credits_reset_at <= NOW();
END;
$$ LANGUAGE plpgsql;

-- Step 8: Verify migration
SELECT 
    'Migration Summary:' as info;

SELECT 
    COUNT(*) as total_subscriptions,
    COUNT(CASE WHEN subscription_tier = 'pro' THEN 1 END) as pro_users,
    COUNT(CASE WHEN subscription_tier = 'free' THEN 1 END) as free_users,
    COUNT(CASE WHEN credits_used > 0 THEN 1 END) as users_with_credits_used
FROM subscriptions;

-- Step 9: Show sample of migrated data
SELECT 
    t.email,
    s.status,
    s.subscription_tier,
    s.daily_limit,
    s.credits_used,
    s.credits_reset_at
FROM subscriptions s
JOIN tenants t ON s.tenant_id = t.id
LIMIT 5;

-- Note: DO NOT drop user_credits table yet!
-- First update all API endpoints to use subscriptions table
SELECT 'IMPORTANT: Update all API endpoints before dropping user_credits table!' as warning;
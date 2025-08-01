-- Fix User Credits to Show Pro Status
-- The app reads subscription_tier from user_credits table, not subscriptions table

-- 1. First, check current status in both tables
SELECT 
    t.email,
    uc.user_id,
    uc.subscription_tier as credits_tier,
    uc.subscription_status as credits_status,
    uc.daily_limit,
    s.status as subscription_status,
    s.plan_name
FROM tenants t
LEFT JOIN user_credits uc ON t.id = uc.user_id
LEFT JOIN subscriptions s ON t.id = s.tenant_id
WHERE t.email = 'janouser11@gmail.com';  -- Replace with your email

-- 2. Update user_credits to reflect Pro status
-- This updates the user to Pro tier with 100 daily limit
UPDATE user_credits
SET 
    subscription_tier = 'pro',
    subscription_status = 'active',
    daily_limit = 100,
    subscription_id = (
        SELECT lemon_squeezy_subscription_id 
        FROM subscriptions 
        WHERE tenant_id = user_credits.user_id
        LIMIT 1
    ),
    customer_id = (
        SELECT lemon_squeezy_customer_id::text
        FROM subscriptions 
        WHERE tenant_id = user_credits.user_id
        LIMIT 1
    ),
    updated_at = NOW()
WHERE user_id IN (
    SELECT tenant_id 
    FROM subscriptions 
    WHERE status = 'active'
);

-- 3. Verify the update
SELECT 
    t.email,
    uc.subscription_tier,
    uc.subscription_status,
    uc.daily_limit,
    uc.credits_used,
    uc.subscription_id,
    s.status as subscription_table_status
FROM tenants t
JOIN user_credits uc ON t.id = uc.user_id
LEFT JOIN subscriptions s ON t.id = s.tenant_id
WHERE uc.subscription_tier = 'pro'
ORDER BY uc.updated_at DESC;

-- 4. If the user_credits record doesn't exist, create it
INSERT INTO user_credits (
    user_id,
    subscription_tier,
    subscription_status,
    daily_limit,
    credits_used,
    credits_reset_at,
    subscription_id,
    customer_id,
    created_at,
    updated_at
)
SELECT 
    s.tenant_id as user_id,
    'pro' as subscription_tier,
    s.status as subscription_status,
    100 as daily_limit,
    0 as credits_used,
    NOW() + INTERVAL '24 hours' as credits_reset_at,
    s.lemon_squeezy_subscription_id as subscription_id,
    s.lemon_squeezy_customer_id as customer_id,
    NOW() as created_at,
    NOW() as updated_at
FROM subscriptions s
WHERE s.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM user_credits uc WHERE uc.user_id = s.tenant_id
  );

-- 5. Final check - all active subscriptions should have pro tier
SELECT 
    'Active Subscriptions' as check_type,
    COUNT(*) as count
FROM subscriptions
WHERE status = 'active'
UNION ALL
SELECT 
    'Pro Tier Users' as check_type,
    COUNT(*) as count
FROM user_credits
WHERE subscription_tier = 'pro';
-- Database Verification Queries for Webhook Debugging
-- Run these in your Supabase SQL Editor

-- 1. Check current user credits (should show 'free' if webhook hasn't fired)
SELECT 
    user_id,
    subscription_tier,
    subscription_status,
    daily_limit,
    customer_id,
    subscription_id,
    last_webhook_event,
    updated_at
FROM user_credits 
WHERE user_id IS NULL  -- For single-user mode
ORDER BY updated_at DESC;

-- 2. Check total webhook events logged
SELECT COUNT(*) as total_events 
FROM subscription_events;

-- 3. Show recent webhook events (if any)
SELECT 
    id,
    event_type,
    processed_at,
    event_data->>'meta' as meta_info,
    event_data->'data'->>'id' as event_id,
    event_data->'data'->'attributes'->>'status' as status
FROM subscription_events 
ORDER BY processed_at DESC 
LIMIT 10;

-- 4. Check for events in last hour
SELECT 
    event_type,
    processed_at,
    EXTRACT(EPOCH FROM (NOW() - processed_at)) / 60 as minutes_ago
FROM subscription_events 
WHERE processed_at > NOW() - INTERVAL '1 hour'
ORDER BY processed_at DESC;

-- 5. Debug: Show full event data for most recent event
SELECT 
    event_type,
    processed_at,
    jsonb_pretty(event_data) as full_event_data
FROM subscription_events 
ORDER BY processed_at DESC 
LIMIT 1;

-- 6. Check if user was upgraded after payment
-- If webhook worked, this should show:
-- subscription_tier = 'pro'
-- daily_limit = 1000
-- subscription_status = 'active'
SELECT 
    CASE 
        WHEN subscription_tier = 'pro' THEN '✅ User upgraded to Pro!'
        ELSE '❌ User still on Free tier'
    END as upgrade_status,
    subscription_tier,
    daily_limit,
    subscription_status,
    last_webhook_event,
    updated_at
FROM user_credits 
WHERE user_id IS NULL;

-- 7. Cleanup test webhook events (optional)
-- DELETE FROM subscription_events 
-- WHERE event_data->>'meta' LIKE '%test%';

-- 8. Reset user to free tier for testing (optional)
-- UPDATE user_credits 
-- SET 
--     subscription_tier = 'free',
--     daily_limit = 10,
--     subscription_status = NULL,
--     customer_id = NULL,
--     subscription_id = NULL,
--     last_webhook_event = NULL
-- WHERE user_id IS NULL;
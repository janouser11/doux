-- Check Subscription Status After Webhook
-- Run this in Supabase SQL Editor to verify everything is working

-- 1. Check tenants table
SELECT 
    id,
    email,
    name,
    created_at,
    updated_at
FROM tenants
ORDER BY created_at DESC
LIMIT 10;

-- 2. Check subscriptions table with tenant details
SELECT 
    s.id,
    s.tenant_id,
    t.email as tenant_email,
    t.name as tenant_name,
    s.lemon_squeezy_subscription_id,
    s.lemon_squeezy_customer_id,
    s.status,
    s.plan_name,
    s.created_at,
    s.updated_at,
    LEFT(s.customer_portal_url, 50) || '...' as portal_url_preview
FROM subscriptions s
JOIN tenants t ON s.tenant_id = t.id
ORDER BY s.updated_at DESC
LIMIT 10;

-- 3. Check subscription events
SELECT 
    id,
    tenant_id,
    event_type,
    processed_at,
    success,
    error_message,
    jsonb_pretty(event_data -> 'meta') as event_meta,
    event_data -> 'data' -> 'attributes' ->> 'status' as subscription_status
FROM subscription_events
ORDER BY processed_at DESC
LIMIT 10;

-- 4. Check specific tenant's subscription (replace with actual email)
SELECT 
    t.id as tenant_id,
    t.email,
    t.name,
    s.status as subscription_status,
    s.plan_name,
    s.lemon_squeezy_subscription_id,
    s.created_at as subscribed_at,
    s.updated_at as last_updated
FROM tenants t
LEFT JOIN subscriptions s ON t.id = s.tenant_id
WHERE t.email = 'janouser11@gmail.com';  -- Replace with your email

-- 5. Count summary
SELECT 
    'Total Tenants' as metric,
    COUNT(*) as count
FROM tenants
UNION ALL
SELECT 
    'Active Subscriptions' as metric,
    COUNT(*) as count
FROM subscriptions
WHERE status = 'active'
UNION ALL
SELECT 
    'Total Subscription Events' as metric,
    COUNT(*) as count
FROM subscription_events
UNION ALL
SELECT 
    'Successful Events' as metric,
    COUNT(*) as count
FROM subscription_events
WHERE success = true;

-- 6. Recent webhook activity (last 24 hours)
SELECT 
    event_type,
    COUNT(*) as event_count,
    MAX(processed_at) as last_processed
FROM subscription_events
WHERE processed_at > NOW() - INTERVAL '24 hours'
GROUP BY event_type
ORDER BY last_processed DESC;

-- 7. Check for any failed events
SELECT 
    id,
    tenant_id,
    event_type,
    processed_at,
    error_message,
    jsonb_pretty(event_data -> 'meta') as event_meta
FROM subscription_events
WHERE success = false
ORDER BY processed_at DESC
LIMIT 10;
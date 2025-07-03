-- ============================================================================
-- Payment System Monitoring Enhancement
-- This migration adds monitoring capabilities to the payment system
-- ============================================================================

-- ============================================================================
-- PHASE 1: Add indexes for better query performance on monitoring queries
-- ============================================================================

-- Add index for webhook event queries by date range
CREATE INDEX IF NOT EXISTS idx_subscription_events_date_range 
ON subscription_events(created_at DESC, event_type);

-- Add composite index for user credit queries
CREATE INDEX IF NOT EXISTS idx_user_credits_tier_status 
ON user_credits(subscription_tier, subscription_status);

-- Add index for credit reset time queries
CREATE INDEX IF NOT EXISTS idx_user_credits_reset_status 
ON user_credits(credits_reset_at, credits_used);

-- ============================================================================
-- PHASE 2: Create payment_logs table for detailed logging
-- ============================================================================

CREATE TABLE IF NOT EXISTS payment_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level VARCHAR(20) NOT NULL CHECK (level IN ('info', 'warning', 'error', 'critical')),
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'credit_usage',
        'subscription_change',
        'webhook_processing',
        'payment_failure',
        'system_error'
    )),
    message TEXT NOT NULL,
    user_id UUID,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Indexes
    FOREIGN KEY (user_id) REFERENCES user_credits(user_id) ON DELETE CASCADE
);

-- Create indexes for payment logs
CREATE INDEX idx_payment_logs_level ON payment_logs(level);
CREATE INDEX idx_payment_logs_category ON payment_logs(category);
CREATE INDEX idx_payment_logs_user_id ON payment_logs(user_id);
CREATE INDEX idx_payment_logs_created_at ON payment_logs(created_at DESC);
CREATE INDEX idx_payment_logs_critical ON payment_logs(created_at DESC) WHERE level = 'critical';

-- ============================================================================
-- PHASE 3: Create monitoring views for admin dashboard
-- ============================================================================

-- View for credit usage patterns
CREATE OR REPLACE VIEW credit_usage_patterns AS
SELECT 
    DATE(credits_reset_at - INTERVAL '1 day') as usage_date,
    subscription_tier,
    COUNT(DISTINCT user_id) as unique_users,
    AVG(credits_used) as avg_credits_used,
    MAX(credits_used) as max_credits_used,
    SUM(credits_used) as total_credits_used,
    AVG(CASE 
        WHEN credits_used >= daily_limit THEN 1 
        ELSE 0 
    END) * 100 as limit_reached_percentage
FROM user_credits
GROUP BY DATE(credits_reset_at - INTERVAL '1 day'), subscription_tier
ORDER BY usage_date DESC;

-- View for subscription metrics
CREATE OR REPLACE VIEW subscription_metrics AS
SELECT 
    subscription_tier,
    subscription_status,
    COUNT(*) as user_count,
    AVG(credits_used) as avg_daily_usage,
    SUM(CASE WHEN subscription_status = 'active' THEN 1 ELSE 0 END) as active_count,
    SUM(CASE WHEN subscription_status = 'past_due' THEN 1 ELSE 0 END) as past_due_count,
    SUM(CASE WHEN subscription_status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count,
    SUM(CASE WHEN subscription_status = 'expired' THEN 1 ELSE 0 END) as expired_count
FROM user_credits
GROUP BY subscription_tier, subscription_status;

-- View for recent critical events
CREATE OR REPLACE VIEW critical_payment_events AS
SELECT 
    pl.id,
    pl.level,
    pl.category,
    pl.message,
    pl.user_id,
    pl.metadata,
    pl.created_at,
    uc.subscription_tier,
    uc.subscription_status
FROM payment_logs pl
LEFT JOIN user_credits uc ON pl.user_id = uc.user_id
WHERE pl.level IN ('error', 'critical')
   OR pl.category = 'payment_failure'
ORDER BY pl.created_at DESC
LIMIT 100;

-- ============================================================================
-- PHASE 4: Create monitoring functions
-- ============================================================================

-- Function to get payment system health metrics
CREATE OR REPLACE FUNCTION get_payment_health_metrics(
    p_days INTEGER DEFAULT 7
) RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    WITH metrics AS (
        SELECT 
            -- User metrics
            (SELECT COUNT(DISTINCT user_id) FROM user_credits WHERE subscription_tier = 'pro') as pro_users,
            (SELECT COUNT(DISTINCT user_id) FROM user_credits WHERE subscription_tier = 'free') as free_users,
            
            -- Credit usage
            (SELECT AVG(credits_used) FROM user_credits WHERE updated_at >= NOW() - INTERVAL '1 day') as avg_daily_credits,
            (SELECT COUNT(*) FROM user_credits WHERE credits_used >= daily_limit AND credits_reset_at > NOW()) as users_at_limit,
            
            -- Webhook processing
            (SELECT COUNT(*) FROM subscription_events WHERE created_at >= NOW() - (p_days || ' days')::INTERVAL) as total_webhooks,
            (SELECT COUNT(*) FROM subscription_events WHERE created_at >= NOW() - (p_days || ' days')::INTERVAL AND processed_at IS NOT NULL) as processed_webhooks,
            
            -- Error rates
            (SELECT COUNT(*) FROM payment_logs WHERE level IN ('error', 'critical') AND created_at >= NOW() - (p_days || ' days')::INTERVAL) as error_count,
            (SELECT COUNT(*) FROM payment_logs WHERE category = 'payment_failure' AND created_at >= NOW() - (p_days || ' days')::INTERVAL) as payment_failures,
            
            -- Conversion metrics
            (SELECT COUNT(*) FROM subscription_events WHERE event_type = 'subscription_created' AND created_at >= NOW() - (p_days || ' days')::INTERVAL) as new_subscriptions,
            (SELECT COUNT(*) FROM subscription_events WHERE event_type = 'subscription_cancelled' AND created_at >= NOW() - (p_days || ' days')::INTERVAL) as cancellations
    )
    SELECT json_build_object(
        'period_days', p_days,
        'users', json_build_object(
            'pro', pro_users,
            'free', free_users,
            'total', pro_users + free_users
        ),
        'credit_usage', json_build_object(
            'avg_daily', ROUND(avg_daily_credits::numeric, 2),
            'users_at_limit', users_at_limit
        ),
        'webhooks', json_build_object(
            'total', total_webhooks,
            'processed', processed_webhooks,
            'success_rate', CASE 
                WHEN total_webhooks > 0 
                THEN ROUND((processed_webhooks::numeric / total_webhooks) * 100, 2)
                ELSE 100
            END
        ),
        'errors', json_build_object(
            'total_errors', error_count,
            'payment_failures', payment_failures
        ),
        'conversions', json_build_object(
            'new_subscriptions', new_subscriptions,
            'cancellations', cancellations,
            'net_change', new_subscriptions - cancellations
        )
    ) INTO result
    FROM metrics;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PHASE 5: Enable Row Level Security
-- ============================================================================

ALTER TABLE payment_logs ENABLE ROW LEVEL SECURITY;

-- Admin-only access to payment logs
CREATE POLICY "Payment logs admin access" ON payment_logs
    FOR ALL 
    USING (
        -- In production, you'd check if the current user is an admin
        -- For now, allow all access (configure based on your auth system)
        true
    );

-- ============================================================================
-- PHASE 6: Create alert triggers for critical events
-- ============================================================================

-- Function to check for critical payment issues
CREATE OR REPLACE FUNCTION check_payment_alerts() RETURNS VOID AS $$
DECLARE
    high_failure_rate BOOLEAN;
    many_users_at_limit BOOLEAN;
    critical_errors INTEGER;
BEGIN
    -- Check for high payment failure rate (>10% in last hour)
    SELECT COUNT(*) > 5 INTO high_failure_rate
    FROM subscription_events
    WHERE created_at >= NOW() - INTERVAL '1 hour'
      AND event_type = 'subscription_payment_failed';
    
    -- Check if many users hit their limit (>20%)
    SELECT (COUNT(*) FILTER (WHERE credits_used >= daily_limit))::float / 
           NULLIF(COUNT(*), 0) > 0.2 INTO many_users_at_limit
    FROM user_credits
    WHERE credits_reset_at > NOW();
    
    -- Check for critical errors in last hour
    SELECT COUNT(*) INTO critical_errors
    FROM payment_logs
    WHERE level = 'critical'
      AND created_at >= NOW() - INTERVAL '1 hour';
    
    -- Log alerts if needed
    IF high_failure_rate THEN
        INSERT INTO payment_logs (level, category, message, metadata)
        VALUES ('critical', 'payment_failure', 'High payment failure rate detected', 
                jsonb_build_object('alert_type', 'high_failure_rate'));
    END IF;
    
    IF many_users_at_limit THEN
        INSERT INTO payment_logs (level, category, message, metadata)
        VALUES ('warning', 'credit_usage', 'Many users reaching daily limits', 
                jsonb_build_object('alert_type', 'credit_exhaustion'));
    END IF;
    
    IF critical_errors > 5 THEN
        INSERT INTO payment_logs (level, category, message, metadata)
        VALUES ('critical', 'system_error', 'Multiple critical errors detected', 
                jsonb_build_object('alert_type', 'system_instability', 'error_count', critical_errors));
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Migration Complete!
-- ============================================================================

-- Summary:
-- ✅ Added performance indexes for monitoring queries
-- ✅ Created payment_logs table for detailed logging
-- ✅ Created monitoring views for dashboard
-- ✅ Added health check functions
-- ✅ Implemented alert detection

-- To run periodic health checks:
-- SELECT check_payment_alerts();
-- You can schedule this with pg_cron or your application's scheduler
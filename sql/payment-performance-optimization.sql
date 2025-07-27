-- ============================================================================
-- Payment System Performance Optimization
-- Additional indexes and optimizations for better performance
-- ============================================================================

-- ============================================================================
-- PHASE 1: Analyze existing indexes and add missing ones
-- ============================================================================

-- Create composite index for credit status checks (most common query)
CREATE INDEX IF NOT EXISTS idx_user_credits_status_check 
ON user_credits(user_id, credits_reset_at, credits_used, daily_limit);

-- Create covering index for subscription queries
CREATE INDEX IF NOT EXISTS idx_user_credits_subscription_covering 
ON user_credits(user_id, subscription_tier, subscription_status) 
INCLUDE (customer_id, subscription_expires_at);

-- Create partial index for active subscriptions only
CREATE INDEX IF NOT EXISTS idx_user_credits_active_pro 
ON user_credits(user_id, subscription_expires_at) 
WHERE subscription_tier = 'pro' AND subscription_status = 'active';

-- Create index for webhook processing
CREATE INDEX IF NOT EXISTS idx_subscription_events_processing 
ON subscription_events(event_type, processed_at) 
WHERE processed_at IS NULL;

-- ============================================================================
-- PHASE 2: Create optimized views for common queries
-- ============================================================================

-- Materialized view for credit status (refresh every minute)
DROP MATERIALIZED VIEW IF EXISTS mv_current_credit_status;
CREATE MATERIALIZED VIEW mv_current_credit_status AS
SELECT 
    user_id,
    credits_used,
    daily_limit,
    subscription_tier,
    credits_reset_at,
    CASE 
        WHEN credits_reset_at <= NOW() THEN 0
        ELSE credits_used
    END as effective_credits_used,
    CASE 
        WHEN credits_reset_at <= NOW() THEN daily_limit
        ELSE daily_limit - credits_used
    END as remaining_credits,
    CASE 
        WHEN credits_reset_at <= NOW() THEN true
        WHEN credits_used < daily_limit THEN true
        ELSE false
    END as can_use_ai,
    subscription_status,
    updated_at
FROM user_credits;

-- Create unique index for fast lookups
CREATE UNIQUE INDEX idx_mv_credit_status_user 
ON mv_current_credit_status(user_id);

-- Create index for filtering
CREATE INDEX idx_mv_credit_status_tier 
ON mv_current_credit_status(subscription_tier, can_use_ai);

-- ============================================================================
-- PHASE 3: Optimize credit check function with view
-- ============================================================================

-- Optimized credit check function using materialized view
CREATE OR REPLACE FUNCTION can_use_ai_operation_optimized(
    p_user_id UUID DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    credit_record RECORD;
    needs_reset BOOLEAN;
BEGIN
    -- Try to get from materialized view first
    SELECT * INTO credit_record
    FROM mv_current_credit_status
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
    
    IF FOUND THEN
        -- Check if view data is stale (older than 1 minute)
        IF credit_record.updated_at < NOW() - INTERVAL '1 minute' THEN
            -- Fallback to direct query
            RETURN can_use_ai_operation(p_user_id);
        END IF;
        
        -- Check if credits need reset
        IF credit_record.credits_reset_at <= NOW() THEN
            -- Reset credits
            UPDATE user_credits
            SET credits_used = 0,
                credits_reset_at = CURRENT_DATE + INTERVAL '1 day'
            WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
            
            -- Return fresh status
            RETURN can_use_ai_operation(p_user_id);
        END IF;
        
        -- Return from view
        RETURN json_build_object(
            'can_use_ai', credit_record.can_use_ai,
            'credits_used', credit_record.effective_credits_used,
            'daily_limit', credit_record.daily_limit,
            'subscription_tier', credit_record.subscription_tier,
            'reset_at', credit_record.credits_reset_at,
            'remaining', credit_record.remaining_credits
        );
    ELSE
        -- No record found, use original function
        RETURN can_use_ai_operation(p_user_id);
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PHASE 4: Create connection pooling configuration
-- ============================================================================

-- Create dedicated role for payment system with connection limit
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'payment_service') THEN
        CREATE ROLE payment_service WITH LOGIN PASSWORD 'secure_password_here';
        GRANT ALL ON SCHEMA public TO payment_service;
        GRANT ALL ON ALL TABLES IN SCHEMA public TO payment_service;
        GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO payment_service;
        GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO payment_service;
        
        -- Set connection limit for this role
        ALTER ROLE payment_service CONNECTION LIMIT 20;
    END IF;
END $$;

-- ============================================================================
-- PHASE 5: Create table partitioning for large tables
-- ============================================================================

-- Partition subscription_events by month for better performance
-- (Only do this if table is large)
/*
-- Example partitioning setup (uncomment if needed)
CREATE TABLE subscription_events_partitioned (
    LIKE subscription_events INCLUDING ALL
) PARTITION BY RANGE (created_at);

-- Create partitions for current and next month
CREATE TABLE subscription_events_y2024m01 PARTITION OF subscription_events_partitioned
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
    
CREATE TABLE subscription_events_y2024m02 PARTITION OF subscription_events_partitioned
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- Migrate data (be careful with this in production)
INSERT INTO subscription_events_partitioned SELECT * FROM subscription_events;
*/

-- ============================================================================
-- PHASE 6: Create maintenance procedures
-- ============================================================================

-- Function to refresh materialized view
CREATE OR REPLACE FUNCTION refresh_credit_status_view() RETURNS void AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_current_credit_status;
END;
$$ LANGUAGE plpgsql;

-- Function to clean up old data
CREATE OR REPLACE FUNCTION cleanup_old_payment_data(
    p_days_to_keep INTEGER DEFAULT 90
) RETURNS JSON AS $$
DECLARE
    events_deleted INTEGER;
    logs_deleted INTEGER;
BEGIN
    -- Delete old subscription events
    DELETE FROM subscription_events
    WHERE created_at < NOW() - (p_days_to_keep || ' days')::INTERVAL
    AND processed_at IS NOT NULL;
    GET DIAGNOSTICS events_deleted = ROW_COUNT;
    
    -- Delete old payment logs
    DELETE FROM payment_logs
    WHERE created_at < NOW() - (p_days_to_keep || ' days')::INTERVAL
    AND level NOT IN ('error', 'critical');
    GET DIAGNOSTICS logs_deleted = ROW_COUNT;
    
    -- Vacuum tables to reclaim space
    VACUUM ANALYZE subscription_events;
    VACUUM ANALYZE payment_logs;
    
    RETURN json_build_object(
        'events_deleted', events_deleted,
        'logs_deleted', logs_deleted,
        'cleanup_date', NOW()
    );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PHASE 7: Query performance statistics
-- ============================================================================

-- Create table for tracking slow queries
CREATE TABLE IF NOT EXISTS payment_query_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_type VARCHAR(50) NOT NULL,
    duration_ms INTEGER NOT NULL,
    user_id UUID,
    cached BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for performance analysis
CREATE INDEX idx_payment_query_stats_analysis 
ON payment_query_stats(query_type, created_at DESC, duration_ms);

-- Function to log query performance
CREATE OR REPLACE FUNCTION log_query_performance(
    p_query_type VARCHAR(50),
    p_duration_ms INTEGER,
    p_user_id UUID DEFAULT NULL,
    p_cached BOOLEAN DEFAULT false
) RETURNS void AS $$
BEGIN
    -- Only log slow queries (>50ms) or a sample of fast queries (1%)
    IF p_duration_ms > 50 OR random() < 0.01 THEN
        INSERT INTO payment_query_stats (query_type, duration_ms, user_id, cached)
        VALUES (p_query_type, p_duration_ms, p_user_id, p_cached);
        
        -- Keep table size manageable
        DELETE FROM payment_query_stats
        WHERE created_at < NOW() - INTERVAL '7 days';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PHASE 8: Create performance monitoring view
-- ============================================================================

CREATE OR REPLACE VIEW payment_performance_summary AS
WITH query_stats AS (
    SELECT 
        query_type,
        COUNT(*) as query_count,
        AVG(duration_ms) as avg_duration,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_ms) as p50_duration,
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) as p95_duration,
        PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY duration_ms) as p99_duration,
        MAX(duration_ms) as max_duration,
        SUM(CASE WHEN cached THEN 1 ELSE 0 END)::FLOAT / COUNT(*) * 100 as cache_hit_rate
    FROM payment_query_stats
    WHERE created_at > NOW() - INTERVAL '1 hour'
    GROUP BY query_type
)
SELECT 
    query_type,
    query_count,
    ROUND(avg_duration::numeric, 2) as avg_duration_ms,
    p50_duration as median_duration_ms,
    p95_duration as p95_duration_ms,
    p99_duration as p99_duration_ms,
    max_duration as max_duration_ms,
    ROUND(cache_hit_rate::numeric, 2) as cache_hit_percentage
FROM query_stats
ORDER BY query_count DESC;

-- ============================================================================
-- Migration Complete!
-- ============================================================================

-- Summary:
-- ✅ Added optimized indexes for common queries
-- ✅ Created materialized view for fast credit checks
-- ✅ Implemented connection pooling configuration
-- ✅ Added query performance tracking
-- ✅ Created maintenance procedures
-- ✅ Set up performance monitoring views

-- Maintenance tasks to schedule:
-- 1. Refresh materialized view every minute:
--    SELECT refresh_credit_status_view();
-- 
-- 2. Clean up old data weekly:
--    SELECT cleanup_old_payment_data(90);
-- 
-- 3. Analyze tables daily:
--    ANALYZE user_credits, subscription_events, payment_logs;
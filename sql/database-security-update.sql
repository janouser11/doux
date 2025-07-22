-- Database Security Update
-- This file contains all the security updates that should be applied to database.sql
-- It includes multi-tenant tables, secure functions, and proper RLS policies

-- ============================================================================
-- MULTI-TENANT TABLES (Add these to database.sql)
-- ============================================================================

-- Tenants table - stores user information from Google OAuth
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_login TIMESTAMPTZ DEFAULT NOW(),
    preferences JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true
);

-- API Usage tracking for credit system
CREATE TABLE IF NOT EXISTS api_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    operations_count INTEGER DEFAULT 0,
    last_operation TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, date)
);

-- Admin notifications table
CREATE TABLE IF NOT EXISTS admin_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (type IN ('credit_limit', 'abuse_detected', 'system_alert', 'user_feedback'))
);

-- User credits table for subscription management
CREATE TABLE IF NOT EXISTS user_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE,
    credits_used INTEGER DEFAULT 0,
    daily_limit INTEGER DEFAULT 10,
    subscription_tier VARCHAR(20) DEFAULT 'free',
    credits_reset_at TIMESTAMPTZ DEFAULT (CURRENT_DATE + INTERVAL '1 day'),
    subscription_id VARCHAR(255),
    customer_id VARCHAR(255),
    subscription_status VARCHAR(50) DEFAULT 'inactive',
    subscription_renewed_at TIMESTAMPTZ,
    subscription_expires_at TIMESTAMPTZ,
    last_webhook_event VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscription events table
CREATE TABLE IF NOT EXISTS subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- UPDATE EXISTING TABLES FOR MULTI-TENANT
-- ============================================================================

-- Add tenant_id to tasks table if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'tasks' AND column_name = 'tenant_id') THEN
        ALTER TABLE tasks ADD COLUMN tenant_id UUID;
    END IF;
END $$;

-- Add tenant_id to conversations table if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'conversations' AND column_name = 'tenant_id') THEN
        ALTER TABLE conversations ADD COLUMN tenant_id UUID;
    END IF;
END $$;

-- Add tenant_id to feedback table if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'feedback' AND column_name = 'tenant_id') THEN
        ALTER TABLE feedback ADD COLUMN tenant_id UUID;
    END IF;
END $$;

-- ============================================================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- Tenant indexes
CREATE INDEX IF NOT EXISTS idx_tenants_google_id ON tenants(google_id);
CREATE INDEX IF NOT EXISTS idx_tenants_email ON tenants(email);
CREATE INDEX IF NOT EXISTS idx_tenants_created_at ON tenants(created_at);

-- API usage indexes
CREATE INDEX IF NOT EXISTS idx_api_usage_tenant_date ON api_usage(tenant_id, date);
CREATE INDEX IF NOT EXISTS idx_api_usage_date ON api_usage(date);

-- Admin notification indexes
CREATE INDEX IF NOT EXISTS idx_admin_notifications_type ON admin_notifications(type);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_is_read ON admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_created_at ON admin_notifications(created_at);

-- User credits indexes
CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_subscription_id ON user_credits(subscription_id);

-- Subscription events indexes
CREATE INDEX IF NOT EXISTS idx_subscription_events_user_id ON subscription_events(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_event_type ON subscription_events(event_type);

-- Task tenant indexes
CREATE INDEX IF NOT EXISTS idx_tasks_tenant_id ON tasks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tasks_tenant_status ON tasks(tenant_id, status);

-- Conversation tenant index
CREATE INDEX IF NOT EXISTS idx_conversations_tenant_id ON conversations(tenant_id);

-- Feedback tenant index
CREATE INDEX IF NOT EXISTS idx_feedback_tenant_id ON feedback(tenant_id);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

-- Update RLS on daily_usage_metrics (fix security issue)
ALTER TABLE daily_usage_metrics ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- CREATE RLS POLICIES
-- ============================================================================

-- Drop old insecure policies if they exist
DROP POLICY IF EXISTS "Allow all operations on tasks" ON tasks;
DROP POLICY IF EXISTS "Allow all operations on conversations" ON conversations;
DROP POLICY IF EXISTS "Allow all operations on feedback" ON feedback;
DROP POLICY IF EXISTS "Allow all operations on task_archive" ON task_archive;
DROP POLICY IF EXISTS "Allow all operations on daily_usage_metrics" ON daily_usage_metrics;

-- Tenants policies
CREATE POLICY "tenant_isolation" ON tenants
    FOR ALL USING (auth.uid()::text = google_id);

-- API Usage policies
CREATE POLICY "api_usage_isolation" ON api_usage
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- Tasks policies (multi-tenant)
CREATE POLICY "task_isolation" ON tasks
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- Conversations policies (multi-tenant)
CREATE POLICY "conversation_isolation" ON conversations
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- Feedback policies (multi-tenant)
CREATE POLICY "feedback_isolation" ON feedback
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- Admin notifications policies
CREATE POLICY "admin_notification_isolation" ON admin_notifications
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- Task archive policies (multi-tenant)
CREATE POLICY "task_archive_isolation" ON task_archive
    FOR ALL USING (tenant_id IN (
        SELECT id FROM tenants WHERE auth.uid()::text = google_id
    ));

-- User credits policies
CREATE POLICY "users_see_own_credits" ON user_credits
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "service_role_manage_credits" ON user_credits
    FOR ALL USING (auth.role() = 'service_role');

-- Subscription events policies
CREATE POLICY "users_see_own_events" ON subscription_events
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "service_role_manage_events" ON subscription_events
    FOR ALL USING (auth.role() = 'service_role');

-- Daily usage metrics policies (secure)
CREATE POLICY "service_role_full_access" ON daily_usage_metrics 
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "authenticated_users_read_metrics" ON daily_usage_metrics 
    FOR SELECT USING (auth.role() = 'authenticated');

-- ============================================================================
-- CREATE SECURE VIEW
-- ============================================================================

-- Current subscriptions view (without SECURITY DEFINER)
CREATE OR REPLACE VIEW current_subscriptions AS
SELECT 
    user_id,
    subscription_id,
    customer_id,
    subscription_status,
    subscription_tier,
    daily_limit,
    subscription_renewed_at,
    subscription_expires_at
FROM user_credits
WHERE subscription_status IN ('active', 'past_due')
  AND (subscription_expires_at IS NULL OR subscription_expires_at > NOW());

-- ============================================================================
-- NOTES FOR UPDATING database.sql
-- ============================================================================

-- When updating database.sql, ensure:
-- 1. Replace all function definitions with the secure versions from secure-functions.sql
-- 2. Add all the multi-tenant tables above
-- 3. Update existing tables to include tenant_id
-- 4. Replace the simple "Allow all" RLS policies with the secure ones above
-- 5. Ensure all functions have SET search_path = ''
-- 6. Add proper indexes for performance
-- 7. Enable RLS on all tables that contain user data

-- The final database.sql should support both:
-- - Single-user deployment (with tenant_id being optional/NULL)
-- - Multi-tenant deployment with Google OAuth
-- Multi-Tenant Database Migration for Doux
-- This migration transforms from single-user to multi-tenant architecture
-- WARNING: This will wipe all existing data

-- ============================================================================
-- STEP 1: Clean slate - Drop existing tables and data
-- ============================================================================

-- Drop existing tables to start fresh
DROP TABLE IF EXISTS conversations CASCADE;
DROP TABLE IF EXISTS tasks CASCADE;

-- ============================================================================
-- STEP 2: Create new multi-tenant schema
-- ============================================================================

-- Tenants table - stores user information from Google OAuth
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_id VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Metadata
  preferences JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true
);

-- API Usage tracking for credit system
CREATE TABLE api_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  operations_count INTEGER DEFAULT 0,
  last_operation TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  UNIQUE(tenant_id, date)
);

-- Tasks table - now with tenant isolation
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'inbox',
  priority VARCHAR(50) NOT NULL DEFAULT 'medium',
  due_date TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Original metadata field for compatibility
  metadata JSONB DEFAULT '{}',
  
  -- Constraints
  CHECK (status IN ('inbox', 'active', 'completed', 'archived')),
  CHECK (priority IN ('urgent', 'high', 'medium', 'low'))
);

-- Conversations table - now with tenant isolation  
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  messages JSONB NOT NULL DEFAULT '[]',
  task_operations JSONB DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Feedback table - for user feedback collection
CREATE TABLE feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  CHECK (type IN ('bug', 'feature', 'general', 'credit'))
);

-- Admin notifications table - for credit limit violations and other admin alerts
CREATE TABLE admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  CHECK (type IN ('credit_limit', 'abuse_detected', 'system_alert', 'user_feedback'))
);

-- ============================================================================
-- STEP 3: Analytics Tables (Simple approach)
-- ============================================================================

-- Task archive - for ML training (stores all tasks with original input)
CREATE TABLE task_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  original_input TEXT NOT NULL, -- The user's natural language input
  parsed_output JSONB NOT NULL, -- The structured task data that was created
  task_id UUID, -- Reference to the actual task (may be null if task deleted)
  operation_type VARCHAR(50) NOT NULL, -- 'create', 'update', 'delete'
  success BOOLEAN NOT NULL DEFAULT true,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  CHECK (operation_type IN ('create', 'update', 'delete', 'query'))
);

-- Daily usage metrics - pre-aggregated for admin dashboard
CREATE TABLE daily_usage_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  active_users INTEGER DEFAULT 0,
  total_tasks_created INTEGER DEFAULT 0,
  total_api_operations INTEGER DEFAULT 0,
  avg_operations_per_user DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  UNIQUE(date)
);

-- ============================================================================
-- STEP 4: Create indexes for performance
-- ============================================================================

-- Tenant indexes
CREATE INDEX idx_tenants_google_id ON tenants(google_id);
CREATE INDEX idx_tenants_email ON tenants(email);
CREATE INDEX idx_tenants_created_at ON tenants(created_at);

-- API usage indexes
CREATE INDEX idx_api_usage_tenant_date ON api_usage(tenant_id, date);
CREATE INDEX idx_api_usage_date ON api_usage(date);

-- Task indexes
CREATE INDEX idx_tasks_tenant_id ON tasks(tenant_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_created_at ON tasks(created_at);
CREATE INDEX idx_tasks_tenant_status ON tasks(tenant_id, status);

-- Conversation indexes
CREATE INDEX idx_conversations_tenant_id ON conversations(tenant_id);
CREATE INDEX idx_conversations_created_at ON conversations(created_at);

-- Feedback indexes
CREATE INDEX idx_feedback_tenant_id ON feedback(tenant_id);
CREATE INDEX idx_feedback_type ON feedback(type);
CREATE INDEX idx_feedback_created_at ON feedback(created_at);

-- Admin notification indexes
CREATE INDEX idx_admin_notifications_type ON admin_notifications(type);
CREATE INDEX idx_admin_notifications_is_read ON admin_notifications(is_read);
CREATE INDEX idx_admin_notifications_created_at ON admin_notifications(created_at);

-- Analytics indexes
CREATE INDEX idx_task_archive_tenant_id ON task_archive(tenant_id);
CREATE INDEX idx_task_archive_operation_type ON task_archive(operation_type);
CREATE INDEX idx_task_archive_created_at ON task_archive(created_at);
CREATE INDEX idx_daily_usage_metrics_date ON daily_usage_metrics(date);

-- ============================================================================
-- STEP 5: Row Level Security (RLS) Policies
-- ============================================================================

-- Enable RLS on all tenant-specific tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_archive ENABLE ROW LEVEL SECURITY;

-- Analytics tables are admin-only, no RLS needed
-- daily_usage_metrics - admin access only

-- RLS Policies for tenant isolation

-- Tenants: Users can only see their own record
CREATE POLICY tenant_isolation ON tenants
  FOR ALL USING (auth.uid()::text = google_id);

-- API Usage: Users can only see their own usage
CREATE POLICY api_usage_isolation ON api_usage
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- Tasks: Users can only access their own tasks
CREATE POLICY task_isolation ON tasks
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- Conversations: Users can only access their own conversations
CREATE POLICY conversation_isolation ON conversations
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- Feedback: Users can only see their own feedback
CREATE POLICY feedback_isolation ON feedback
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- Admin notifications: Users can only see their own notifications
CREATE POLICY admin_notification_isolation ON admin_notifications
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- Task archive: Users can only see their own archived tasks
CREATE POLICY task_archive_isolation ON task_archive
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE auth.uid()::text = google_id
  ));

-- ============================================================================
-- STEP 6: Functions for common operations
-- ============================================================================

-- Function to get or create tenant from Google OAuth data
CREATE OR REPLACE FUNCTION get_or_create_tenant(
  p_google_id VARCHAR(255),
  p_email VARCHAR(255),
  p_name VARCHAR(255),
  p_avatar_url TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  tenant_uuid UUID;
BEGIN
  -- Try to find existing tenant
  SELECT id INTO tenant_uuid 
  FROM tenants 
  WHERE google_id = p_google_id;
  
  -- If not found, create new tenant
  IF tenant_uuid IS NULL THEN
    INSERT INTO tenants (google_id, email, name, avatar_url)
    VALUES (p_google_id, p_email, p_name, p_avatar_url)
    RETURNING id INTO tenant_uuid;
    
    -- Initialize their daily API usage record
    INSERT INTO api_usage (tenant_id, date, operations_count)
    VALUES (tenant_uuid, CURRENT_DATE, 0)
    ON CONFLICT (tenant_id, date) DO NOTHING;
  ELSE
    -- Update last login and info if tenant exists
    UPDATE tenants 
    SET last_login = NOW(),
        name = p_name,
        avatar_url = COALESCE(p_avatar_url, avatar_url),
        updated_at = NOW()
    WHERE id = tenant_uuid;
  END IF;
  
  RETURN tenant_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check and deduct credits
CREATE OR REPLACE FUNCTION check_and_deduct_credit(
  p_tenant_id UUID,
  p_operation_type VARCHAR(50) DEFAULT 'ai_operation'
) RETURNS JSON AS $$
DECLARE
  current_usage INTEGER;
  daily_limit INTEGER;
  result JSON;
BEGIN
  -- Set daily limit based on environment
  -- Check for staging environment by domain or explicit setting
  IF current_setting('app.environment', true) = 'staging' OR 
     current_setting('request.headers', true)::json->>'host' LIKE '%staging%' OR
     current_setting('request.headers', true)::json->>'host' LIKE '%preview%' THEN
    daily_limit := 100;  -- Staging environment gets 100 operations/day
  ELSE
    daily_limit := 50;   -- Production environment gets 50 operations/day
  END IF;
  -- Get current usage for today
  SELECT COALESCE(operations_count, 0) INTO current_usage
  FROM api_usage 
  WHERE tenant_id = p_tenant_id AND date = CURRENT_DATE;
  
  -- Check if limit exceeded
  IF current_usage >= daily_limit THEN
    -- Create admin notification for limit exceeded
    INSERT INTO admin_notifications (tenant_id, type, title, message, metadata)
    VALUES (
      p_tenant_id,
      'credit_limit',
      'Daily Credit Limit Exceeded',
      'User has exceeded daily credit limit of ' || daily_limit || ' operations.',
      json_build_object('current_usage', current_usage, 'limit', daily_limit, 'operation_type', p_operation_type)
    );
    
    RETURN json_build_object(
      'allowed', false,
      'current_usage', current_usage,
      'limit', daily_limit,
      'remaining', 0,
      'message', 'Daily credit limit exceeded. Please try again tomorrow.'
    );
  END IF;
  
  -- Deduct credit (increment usage)
  INSERT INTO api_usage (tenant_id, date, operations_count, last_operation)
  VALUES (p_tenant_id, CURRENT_DATE, 1, NOW())
  ON CONFLICT (tenant_id, date) 
  DO UPDATE SET 
    operations_count = api_usage.operations_count + 1,
    last_operation = NOW();
  
  -- Get updated usage
  current_usage := current_usage + 1;
  
  -- Send warning at 80% usage
  IF current_usage = (daily_limit * 0.8)::INTEGER THEN
    INSERT INTO admin_notifications (tenant_id, type, title, message, metadata)
    VALUES (
      p_tenant_id,
      'credit_limit',
      'Credit Usage Warning',
      'User has used 80% of daily credit limit (' || current_usage || '/' || daily_limit || ').',
      json_build_object('current_usage', current_usage, 'limit', daily_limit, 'warning_threshold', 0.8)
    );
  END IF;
  
  RETURN json_build_object(
    'allowed', true,
    'current_usage', current_usage,
    'limit', daily_limit,
    'remaining', daily_limit - current_usage,
    'message', 'Credit deducted successfully.'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to archive task operations for ML training
CREATE OR REPLACE FUNCTION archive_task_operation(
  p_tenant_id UUID,
  p_original_input TEXT,
  p_parsed_output JSONB,
  p_task_id UUID DEFAULT NULL,
  p_operation_type VARCHAR(50) DEFAULT 'create',
  p_success BOOLEAN DEFAULT true,
  p_error_message TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  archive_id UUID;
BEGIN
  INSERT INTO task_archive (
    tenant_id, 
    original_input, 
    parsed_output, 
    task_id, 
    operation_type, 
    success, 
    error_message
  )
  VALUES (
    p_tenant_id,
    p_original_input,
    p_parsed_output,
    p_task_id,
    p_operation_type,
    p_success,
    p_error_message
  )
  RETURNING id INTO archive_id;
  
  RETURN archive_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- STEP 7: Set up automatic daily usage metrics aggregation
-- ============================================================================

-- Function to calculate daily metrics (to be run by cron)
CREATE OR REPLACE FUNCTION calculate_daily_metrics(target_date DATE DEFAULT CURRENT_DATE)
RETURNS VOID AS $$
BEGIN
  INSERT INTO daily_usage_metrics (
    date,
    active_users,
    total_tasks_created,
    total_api_operations,
    avg_operations_per_user
  )
  SELECT 
    target_date,
    COUNT(DISTINCT t.id) as active_users,
    COUNT(DISTINCT tasks.id) as total_tasks_created,
    COALESCE(SUM(api_usage.operations_count), 0) as total_api_operations,
    CASE 
      WHEN COUNT(DISTINCT t.id) > 0 
      THEN COALESCE(SUM(api_usage.operations_count), 0)::DECIMAL / COUNT(DISTINCT t.id)
      ELSE 0 
    END as avg_operations_per_user
  FROM tenants t
  LEFT JOIN tasks ON tasks.tenant_id = t.id AND DATE(tasks.created_at) = target_date
  LEFT JOIN api_usage ON api_usage.tenant_id = t.id AND api_usage.date = target_date
  WHERE t.created_at <= target_date + INTERVAL '1 day'
  ON CONFLICT (date) DO UPDATE SET
    active_users = EXCLUDED.active_users,
    total_tasks_created = EXCLUDED.total_tasks_created,
    total_api_operations = EXCLUDED.total_api_operations,
    avg_operations_per_user = EXCLUDED.avg_operations_per_user;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- STEP 8: Insert initial data and test records
-- ============================================================================

-- Calculate metrics for today (will be 0 since no data yet)
SELECT calculate_daily_metrics();

-- ============================================================================
-- Migration Complete
-- ============================================================================

-- Summary of changes:
-- 1. ✅ Dropped existing single-user tables
-- 2. ✅ Created multi-tenant schema with tenant isolation
-- 3. ✅ Added credit system with 50 operations/day limit  
-- 4. ✅ Added analytics tables for ML training
-- 5. ✅ Implemented Row Level Security (RLS) for complete tenant isolation
-- 6. ✅ Created helper functions for common operations
-- 7. ✅ Set up daily metrics aggregation
-- 8. ✅ Added proper indexes for performance

-- Next steps:
-- 1. Configure NextAuth.js with Google OAuth
-- 2. Update API routes to use tenant-scoped queries
-- 3. Implement credit checking in Claude AI operations
-- 4. Update frontend for multi-tenant UI
-- 5. Add comprehensive testing for tenant isolation
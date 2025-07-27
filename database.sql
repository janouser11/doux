-- Doux Task Manager Database Schema
-- Run this in your Supabase SQL Editor

-- Create enums
CREATE TYPE priority_enum AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE status_enum AS ENUM ('inbox', 'active', 'completed', 'archived');

-- Tasks table
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    due_date TIMESTAMPTZ,
    priority priority_enum NOT NULL DEFAULT 'medium',
    status status_enum NOT NULL DEFAULT 'inbox',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'
);

-- Conversations table
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    messages JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_tasks_status_due_date ON tasks (status, due_date);
CREATE INDEX idx_tasks_created_at ON tasks (created_at DESC);
CREATE INDEX idx_tasks_status ON tasks (status) WHERE status != 'archived';
CREATE INDEX idx_conversations_created_at ON conversations (created_at DESC);

-- Enable Row Level Security
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- Create policies (allow all operations for now - in production you'd want proper auth)
CREATE POLICY "Allow all operations on tasks" ON tasks FOR ALL USING (true);
CREATE POLICY "Allow all operations on conversations" ON conversations FOR ALL USING (true);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Create triggers for updated_at
CREATE TRIGGER update_tasks_updated_at 
    BEFORE UPDATE ON tasks 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversations_updated_at 
    BEFORE UPDATE ON conversations 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Function to set completed_at when status changes to completed
CREATE OR REPLACE FUNCTION set_completed_at()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        NEW.completed_at = NOW();
    ELSIF NEW.status != 'completed' AND OLD.status = 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$;

-- Create trigger for completed_at
CREATE TRIGGER set_task_completed_at 
    BEFORE UPDATE ON tasks 
    FOR EACH ROW 
    EXECUTE FUNCTION set_completed_at();

-- Feedback table for user feedback collection
CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(50) NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CHECK (type IN ('bug', 'feature', 'general', 'improvement'))
);

-- Create index for feedback
CREATE INDEX idx_feedback_type ON feedback (type);
CREATE INDEX idx_feedback_created_at ON feedback (created_at DESC);

-- Enable Row Level Security
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

-- Create policy for feedback (allow all operations for now)
CREATE POLICY "Allow all operations on feedback" ON feedback FOR ALL USING (true);

-- Enable realtime for tasks table
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;

-- ============================================================================
-- TASK ARCHIVE SYSTEM FOR ANALYTICS
-- ============================================================================

-- Archive table for task operations (ML training data)
CREATE TABLE task_archive (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID,
    original_input TEXT NOT NULL,
    parsed_output JSONB NOT NULL,
    task_id UUID,
    operation_type VARCHAR(50) NOT NULL,
    success BOOLEAN NOT NULL DEFAULT true,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CHECK (operation_type IN ('create', 'update', 'delete', 'query', 'test'))
);

-- Daily usage metrics for analytics dashboard
CREATE TABLE daily_usage_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    active_users INTEGER DEFAULT 0,
    total_tasks_created INTEGER DEFAULT 0,
    total_api_operations INTEGER DEFAULT 0,
    avg_operations_per_user DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(date)
);

-- Create indexes for archive performance
CREATE INDEX idx_task_archive_tenant_id ON task_archive(tenant_id);
CREATE INDEX idx_task_archive_operation_type ON task_archive(operation_type);
CREATE INDEX idx_task_archive_created_at ON task_archive(created_at);
CREATE INDEX idx_task_archive_task_id ON task_archive(task_id);
CREATE INDEX idx_daily_usage_metrics_date ON daily_usage_metrics(date);

-- Function to archive task operations
CREATE OR REPLACE FUNCTION archive_task_operation(
    p_tenant_id UUID,
    p_original_input TEXT,
    p_parsed_output JSONB,
    p_task_id UUID DEFAULT NULL,
    p_operation_type VARCHAR(50) DEFAULT 'create',
    p_success BOOLEAN DEFAULT true,
    p_error_message TEXT DEFAULT NULL
) RETURNS UUID
SET search_path = ''
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    archive_id UUID;
BEGIN
    -- Validate operation type
    IF p_operation_type NOT IN ('create', 'update', 'delete', 'query', 'test') THEN
        RAISE EXCEPTION 'Invalid operation_type: %. Must be one of: create, update, delete, query, test', p_operation_type;
    END IF;
    
    INSERT INTO public.task_archive (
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
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the main operation
        RAISE WARNING 'Archive operation failed: %', SQLERRM;
        RETURN NULL;
END;
$$;

-- Function to calculate daily metrics
CREATE OR REPLACE FUNCTION calculate_daily_metrics(target_date DATE DEFAULT CURRENT_DATE)
RETURNS VOID
SET search_path = ''
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    INSERT INTO public.daily_usage_metrics (
        date,
        active_users,
        total_tasks_created,
        total_api_operations,
        avg_operations_per_user
    )
    SELECT 
        target_date,
        1 as active_users, -- Single user system for now
        COUNT(DISTINCT CASE WHEN public.tasks.id IS NOT NULL THEN public.tasks.id END) as total_tasks_created,
        COUNT(DISTINCT CASE WHEN public.task_archive.id IS NOT NULL THEN public.task_archive.id END) as total_api_operations,
        COUNT(DISTINCT CASE WHEN public.task_archive.id IS NOT NULL THEN public.task_archive.id END)::DECIMAL as avg_operations_per_user
    FROM public.tasks
    LEFT JOIN public.task_archive ON DATE(public.task_archive.created_at) = target_date
    WHERE DATE(public.tasks.created_at) = target_date OR public.task_archive.id IS NOT NULL
    ON CONFLICT (date) DO UPDATE SET
        active_users = EXCLUDED.active_users,
        total_tasks_created = EXCLUDED.total_tasks_created,
        total_api_operations = EXCLUDED.total_api_operations,
        avg_operations_per_user = EXCLUDED.avg_operations_per_user;
END;
$$;

-- Trigger function for automatic archiving
CREATE OR REPLACE FUNCTION trigger_archive_task_operation()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    operation_type_value VARCHAR(50);
    original_input_value TEXT;
BEGIN
    -- Determine operation type
    IF TG_OP = 'INSERT' THEN
        operation_type_value := 'create';
        original_input_value := 'Database trigger: Task created - ' || NEW.title;
    ELSIF TG_OP = 'UPDATE' THEN
        operation_type_value := 'update';
        original_input_value := 'Database trigger: Task updated - ' || NEW.title;
    ELSIF TG_OP = 'DELETE' THEN
        operation_type_value := 'delete';
        original_input_value := 'Database trigger: Task deleted - ' || OLD.title;
    END IF;
    
    -- Archive the operation
    PERFORM public.archive_task_operation(
        COALESCE(
            CASE WHEN TG_OP = 'DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END,
            '00000000-0000-0000-0000-000000000000'::UUID
        ),
        original_input_value,
        jsonb_build_object(
            'action', operation_type_value,
            'task_data', CASE 
                WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD)
                ELSE to_jsonb(NEW)
            END,
            'trigger_source', 'database_trigger',
            'timestamp', NOW()
        ),
        CASE 
            WHEN TG_OP = 'DELETE' THEN OLD.id
            ELSE NEW.id
        END,
        operation_type_value,
        true,
        NULL
    );
    
    -- Return appropriate record
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log warning but don't fail the main operation
        RAISE WARNING 'Archive trigger failed: %', SQLERRM;
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        ELSE
            RETURN NEW;
        END IF;
END;
$$;

-- Create trigger on tasks table (bulletproof archiving)
CREATE TRIGGER task_archive_trigger
    AFTER INSERT OR UPDATE OR DELETE ON tasks
    FOR EACH ROW EXECUTE FUNCTION trigger_archive_task_operation();

-- Enable Row Level Security for archive tables
ALTER TABLE task_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_usage_metrics ENABLE ROW LEVEL SECURITY;

-- Create policies for archive tables (allow all for single-user system)
CREATE POLICY "Allow all operations on task_archive" ON task_archive FOR ALL USING (true);

-- Create policies for daily_usage_metrics (secure access)
-- Service role has full access (for system operations)
CREATE POLICY "service_role_full_access" ON daily_usage_metrics
    FOR ALL 
    USING (auth.role() = 'service_role');

-- Authenticated users can read aggregated metrics (no PII)
CREATE POLICY "authenticated_users_read_metrics" ON daily_usage_metrics
    FOR SELECT 
    USING (auth.role() = 'authenticated');

-- Subscriptions table for Lemon Squeezy integration
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    lemon_squeezy_subscription_id VARCHAR(255) UNIQUE,
    checkout_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'free' CHECK (status IN ('free', 'active', 'cancelled', 'expired', 'past_due')),
    customer_portal_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for subscriptions table
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_ls_subscription_id ON subscriptions(lemon_squeezy_subscription_id);
CREATE INDEX idx_subscriptions_checkout_id ON subscriptions(checkout_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);

-- Enable Row Level Security for subscriptions
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only read their own subscription
CREATE POLICY "Users can read own subscription" ON subscriptions
    FOR SELECT USING (auth.uid() = user_id);

-- RLS Policy: Only service role can insert/update/delete
CREATE POLICY "Service role can manage subscriptions" ON subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- Trigger to update the updated_at column for subscriptions
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
-- Database Schema Update - Security Hardened Version
-- This file contains the complete production database schema with all security fixes
-- Updated from production export to ensure new deployments have the same security level

-- ============================================================================
-- SECURE FUNCTION DEFINITIONS (From Production Export)
-- ============================================================================

-- All functions include SET search_path = '' to prevent SQL injection
-- SECURITY DEFINER is used only where necessary and always with search_path protection

-- Trigger function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Trigger function to set completed_at when status changes
CREATE OR REPLACE FUNCTION public.set_completed_at()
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

-- Function to archive task operations for ML training and analytics
CREATE OR REPLACE FUNCTION public.archive_task_operation(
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

-- Function to calculate daily usage metrics
CREATE OR REPLACE FUNCTION public.calculate_daily_metrics(target_date DATE DEFAULT CURRENT_DATE)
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

-- Trigger function for automatic task archiving
CREATE OR REPLACE FUNCTION public.trigger_archive_task_operation()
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

-- Multi-tenant function to get or create tenant from Google OAuth
CREATE OR REPLACE FUNCTION public.get_or_create_tenant(
    p_google_id VARCHAR(255),
    p_email VARCHAR(255),
    p_name VARCHAR(255),
    p_avatar_url TEXT DEFAULT NULL
) RETURNS UUID
SET search_path = ''
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    tenant_uuid UUID;
BEGIN
    -- Try to find existing tenant
    SELECT id INTO tenant_uuid 
    FROM public.tenants 
    WHERE google_id = p_google_id;
    
    -- If not found, create new tenant
    IF tenant_uuid IS NULL THEN
        INSERT INTO public.tenants (google_id, email, name, avatar_url)
        VALUES (p_google_id, p_email, p_name, p_avatar_url)
        RETURNING id INTO tenant_uuid;
        
        -- Initialize their daily API usage record
        INSERT INTO public.api_usage (tenant_id, date, operations_count)
        VALUES (tenant_uuid, CURRENT_DATE, 0)
        ON CONFLICT (tenant_id, date) DO NOTHING;
    ELSE
        -- Update last login and info if tenant exists
        UPDATE public.tenants 
        SET last_login = NOW(),
            name = p_name,
            avatar_url = COALESCE(p_avatar_url, avatar_url),
            updated_at = NOW()
        WHERE id = tenant_uuid;
    END IF;
    
    RETURN tenant_uuid;
END;
$$;

-- Credit system function to check and deduct credits
CREATE OR REPLACE FUNCTION public.check_and_deduct_credit(
    p_tenant_id UUID,
    p_operation_type VARCHAR(50) DEFAULT 'ai_operation'
) RETURNS JSON
SET search_path = ''
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    current_usage INTEGER;
    daily_limit INTEGER;
    result JSON;
BEGIN
    -- Set daily limit based on environment
    IF current_setting('app.environment', true) = 'staging' OR 
       current_setting('request.headers', true)::json->>'host' LIKE '%staging%' OR
       current_setting('request.headers', true)::json->>'host' LIKE '%preview%' THEN
        daily_limit := 100;  -- Staging environment gets 100 operations/day
    ELSE
        daily_limit := 50;   -- Production environment gets 50 operations/day
    END IF;
    
    -- Get current usage for today
    SELECT COALESCE(operations_count, 0) INTO current_usage
    FROM public.api_usage 
    WHERE tenant_id = p_tenant_id AND date = CURRENT_DATE;
    
    -- Check if limit exceeded
    IF current_usage >= daily_limit THEN
        -- Create admin notification for limit exceeded
        INSERT INTO public.admin_notifications (tenant_id, type, title, message, metadata)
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
    INSERT INTO public.api_usage (tenant_id, date, operations_count, last_operation)
    VALUES (p_tenant_id, CURRENT_DATE, 1, NOW())
    ON CONFLICT (tenant_id, date) 
    DO UPDATE SET 
        operations_count = public.api_usage.operations_count + 1,
        last_operation = NOW();
    
    -- Get updated usage
    current_usage := current_usage + 1;
    
    -- Send warning at 80% usage
    IF current_usage = (daily_limit * 0.8)::INTEGER THEN
        INSERT INTO public.admin_notifications (tenant_id, type, title, message, metadata)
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
$$;

-- Function to check if user can use AI operation
CREATE OR REPLACE FUNCTION public.can_use_ai_operation(p_user_id UUID DEFAULT NULL)
RETURNS JSON
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    current_credits INTEGER;
    user_daily_limit INTEGER;
    user_subscription_tier VARCHAR(20);
    reset_time TIMESTAMPTZ;
BEGIN
    -- Get user's current credit status
    SELECT 
        credits_used,
        daily_limit,
        subscription_tier,
        credits_reset_at
    INTO 
        current_credits,
        user_daily_limit,
        user_subscription_tier,
        reset_time
    FROM public.user_credits
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
    
    -- If no record exists, create one
    IF NOT FOUND THEN
        PERFORM public.initialize_user_credits(p_user_id);
        current_credits := 0;
        user_daily_limit := 10;
        user_subscription_tier := 'free';
        reset_time := CURRENT_DATE + INTERVAL '1 day';
    END IF;
    
    -- Check if credits need to be reset
    IF reset_time <= NOW() THEN
        UPDATE public.user_credits
        SET credits_used = 0,
            credits_reset_at = CURRENT_DATE + INTERVAL '1 day'
        WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id;
        current_credits := 0;
    END IF;
    
    RETURN json_build_object(
        'can_use_ai', current_credits < user_daily_limit,
        'credits_used', current_credits,
        'daily_limit', user_daily_limit,
        'subscription_tier', user_subscription_tier,
        'reset_at', reset_time,
        'remaining', user_daily_limit - current_credits
    );
END;
$$;

-- Function to use AI credit
CREATE OR REPLACE FUNCTION public.use_ai_credit(p_user_id UUID DEFAULT NULL)
RETURNS JSON
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    check_result JSON;
    new_credits INTEGER;
BEGIN
    -- First check if user can use AI
    check_result := public.can_use_ai_operation(p_user_id);
    
    IF NOT (check_result->>'can_use_ai')::BOOLEAN THEN
        RETURN check_result;
    END IF;
    
    -- Increment credits used
    UPDATE public.user_credits
    SET credits_used = credits_used + 1,
        updated_at = NOW()
    WHERE (user_id IS NULL AND p_user_id IS NULL) OR user_id = p_user_id
    RETURNING credits_used INTO new_credits;
    
    -- Return updated status
    RETURN public.can_use_ai_operation(p_user_id);
END;
$$;

-- Function to initialize user credits
CREATE OR REPLACE FUNCTION public.initialize_user_credits(p_user_id UUID DEFAULT NULL)
RETURNS UUID
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    credit_id UUID;
BEGIN
    INSERT INTO public.user_credits (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING
    RETURNING id INTO credit_id;
    
    RETURN credit_id;
END;
$$;

-- Function to update subscription status
CREATE OR REPLACE FUNCTION public.update_subscription_status(
    p_user_id UUID,
    p_subscription_id VARCHAR,
    p_customer_id VARCHAR,
    p_status VARCHAR,
    p_event_type VARCHAR,
    p_event_data JSONB,
    p_renewed_at TIMESTAMPTZ DEFAULT NULL,
    p_expires_at TIMESTAMPTZ DEFAULT NULL
) RETURNS VOID
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    -- Update user_credits
    UPDATE public.user_credits
    SET 
        subscription_id = p_subscription_id,
        customer_id = p_customer_id,
        subscription_status = p_status,
        subscription_tier = CASE 
            WHEN p_status IN ('active', 'past_due') THEN 'pro'
            ELSE 'free'
        END,
        daily_limit = CASE 
            WHEN p_status IN ('active', 'past_due') THEN 100
            ELSE 10
        END,
        subscription_renewed_at = COALESCE(p_renewed_at, subscription_renewed_at),
        subscription_expires_at = COALESCE(p_expires_at, subscription_expires_at),
        last_webhook_event = p_event_type,
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    -- Record the event
    INSERT INTO public.subscription_events (
        user_id,
        event_type,
        event_data,
        processed_at
    ) VALUES (
        p_user_id,
        p_event_type,
        p_event_data,
        NOW()
    );
END;
$$;

-- ============================================================================
-- RLS POLICIES (From Production Export)
-- ============================================================================

-- Enable RLS on daily_usage_metrics (was missing)
ALTER TABLE public.daily_usage_metrics ENABLE ROW LEVEL SECURITY;

-- Drop old policy if exists
DROP POLICY IF EXISTS "Allow all operations on daily_usage_metrics" ON public.daily_usage_metrics;

-- Service role has full access (for system operations)
CREATE POLICY "service_role_full_access" ON public.daily_usage_metrics 
    FOR ALL 
    USING (auth.role() = 'service_role');

-- Authenticated users can read aggregated metrics (no PII)
CREATE POLICY "authenticated_users_read_metrics" ON public.daily_usage_metrics 
    FOR SELECT 
    USING (auth.role() = 'authenticated');

-- ============================================================================
-- SECURE VIEW DEFINITIONS (From Production Export)
-- ============================================================================

-- Current subscriptions view (without SECURITY DEFINER)
CREATE OR REPLACE VIEW public.current_subscriptions AS
SELECT 
    user_id,
    subscription_id,
    customer_id,
    subscription_status,
    subscription_tier,
    daily_limit,
    subscription_renewed_at,
    subscription_expires_at
FROM public.user_credits
WHERE subscription_status IN ('active', 'past_due')
  AND (subscription_expires_at IS NULL OR subscription_expires_at > NOW());

-- ============================================================================
-- ADDITIONAL SECURITY TABLES (If Not Already Created)
-- ============================================================================

-- User credits table for subscription management
CREATE TABLE IF NOT EXISTS public.user_credits (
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

-- Subscription events table for webhook logging
CREATE TABLE IF NOT EXISTS public.subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes if not exists
CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON public.user_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_subscription_id ON public.user_credits(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_user_id ON public.subscription_events(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_event_type ON public.subscription_events(event_type);

-- Enable RLS on these tables
ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_credits
CREATE POLICY "users_see_own_credits" ON public.user_credits
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "service_role_manage_credits" ON public.user_credits
    FOR ALL USING (auth.role() = 'service_role');

-- RLS policies for subscription_events
CREATE POLICY "users_see_own_events" ON public.subscription_events
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "service_role_manage_events" ON public.subscription_events
    FOR ALL USING (auth.role() = 'service_role');

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- After applying updates, run these to verify security:

-- Check functions have SET search_path
SELECT 
    p.proname as function_name,
    CASE 
        WHEN p.proconfig IS NOT NULL AND array_to_string(p.proconfig, ',') LIKE '%search_path%' 
        THEN '✅ SECURE'
        ELSE '❌ NEEDS FIX'
    END as security_status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND p.prokind = 'f'
ORDER BY p.proname;

-- Check RLS status
SELECT 
    tablename,
    CASE WHEN rowsecurity THEN '✅ ENABLED' ELSE '❌ DISABLED' END as rls_status
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Check for SECURITY DEFINER views
SELECT 
    viewname,
    CASE 
        WHEN definition ILIKE '%SECURITY DEFINER%' THEN '❌ HAS SECURITY DEFINER'
        ELSE '✅ SECURE'
    END as security_status
FROM pg_views
WHERE schemaname = 'public'
ORDER BY viewname;

-- ============================================================================
-- NOTES
-- ============================================================================

-- This schema update includes:
-- 1. All functions with SET search_path = '' to prevent SQL injection
-- 2. Proper RLS policies on all sensitive tables
-- 3. Secure view definitions without SECURITY DEFINER
-- 4. Complete multi-tenant support with Google OAuth
-- 5. Credit system for API usage limiting
-- 6. Subscription management for pro features

-- To apply to a new Supabase instance:
-- 1. Create the base tables first (from database.sql)
-- 2. Run this script to add/update all functions and policies
-- 3. Run the verification queries to ensure security is properly configured
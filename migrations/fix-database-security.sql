-- Database Security Fixes Migration
-- This migration addresses security vulnerabilities identified by the database linter
-- Apply this to both staging and production databases

-- ============================================================================
-- STEP 1: Fix Functions Missing SET search_path
-- ============================================================================

-- 1. Fix update_updated_at_column function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 2. Fix set_completed_at function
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

-- 3. Fix archive_task_operation function (from database.sql version)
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

-- 4. Fix calculate_daily_metrics function (from database.sql version)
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

-- 5. Fix trigger_archive_task_operation function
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

-- ============================================================================
-- STEP 2: Enable RLS on daily_usage_metrics Table
-- ============================================================================

-- Enable RLS on daily_usage_metrics (it was missing)
ALTER TABLE public.daily_usage_metrics ENABLE ROW LEVEL SECURITY;

-- Drop the old policy if it exists
DROP POLICY IF EXISTS "Allow all operations on daily_usage_metrics" ON public.daily_usage_metrics;

-- Create service role access policy (for system operations only)
CREATE POLICY "service_role_full_access" ON public.daily_usage_metrics
    FOR ALL 
    USING (auth.role() = 'service_role');

-- Optional: Allow authenticated users to read aggregated metrics (no PII)
CREATE POLICY "authenticated_users_read_metrics" ON public.daily_usage_metrics
    FOR SELECT 
    USING (auth.role() = 'authenticated');

-- ============================================================================
-- STEP 3: Fix Functions from multi-tenant migration (if they exist)
-- ============================================================================

-- Check if these functions exist before trying to replace them
DO $$
BEGIN
    -- Fix check_and_deduct_credit if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'check_and_deduct_credit'
    ) THEN
        EXECUTE 'CREATE OR REPLACE FUNCTION check_and_deduct_credit(
            p_tenant_id UUID,
            p_operation_type VARCHAR(50) DEFAULT ''ai_operation''
        ) RETURNS JSON
        SET search_path = ''''
        LANGUAGE plpgsql SECURITY DEFINER AS $func$
        DECLARE
            current_usage INTEGER;
            daily_limit INTEGER;
            result JSON;
        BEGIN
            -- Set daily limit based on environment
            IF current_setting(''app.environment'', true) = ''staging'' OR 
               current_setting(''request.headers'', true)::json->>''host'' LIKE ''%staging%'' OR
               current_setting(''request.headers'', true)::json->>''host'' LIKE ''%preview%'' THEN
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
                    ''credit_limit'',
                    ''Daily Credit Limit Exceeded'',
                    ''User has exceeded daily credit limit of '' || daily_limit || '' operations.'',
                    json_build_object(''current_usage'', current_usage, ''limit'', daily_limit, ''operation_type'', p_operation_type)
                );
                
                RETURN json_build_object(
                    ''allowed'', false,
                    ''current_usage'', current_usage,
                    ''limit'', daily_limit,
                    ''remaining'', 0,
                    ''message'', ''Daily credit limit exceeded. Please try again tomorrow.''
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
                    ''credit_limit'',
                    ''Credit Usage Warning'',
                    ''User has used 80% of daily credit limit ('' || current_usage || ''/'' || daily_limit || '').'',
                    json_build_object(''current_usage'', current_usage, ''limit'', daily_limit, ''warning_threshold'', 0.8)
                );
            END IF;
            
            RETURN json_build_object(
                ''allowed'', true,
                ''current_usage'', current_usage,
                ''limit'', daily_limit,
                ''remaining'', daily_limit - current_usage,
                ''message'', ''Credit deducted successfully.''
            );
        END;
        $func$';
    END IF;
    
    -- Fix get_or_create_tenant if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'get_or_create_tenant'
    ) THEN
        EXECUTE 'CREATE OR REPLACE FUNCTION get_or_create_tenant(
            p_google_id VARCHAR(255),
            p_email VARCHAR(255),
            p_name VARCHAR(255),
            p_avatar_url TEXT DEFAULT NULL
        ) RETURNS UUID
        SET search_path = ''''
        LANGUAGE plpgsql SECURITY DEFINER AS $func$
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
        $func$';
    END IF;
END $$;

-- ============================================================================
-- STEP 4: Fix Additional Functions That May Exist in Production
-- ============================================================================

-- The database linter reported these functions exist, but they're not in source control.
-- This section attempts to fix them if they exist in your production database.

DO $$
BEGIN
    -- Fix use_ai_credit if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'use_ai_credit'
    ) THEN
        -- Get the function definition and add SET search_path
        RAISE NOTICE 'Function use_ai_credit exists - you need to manually add SET search_path = '''' to it';
    END IF;
    
    -- Fix can_use_ai_operation if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'can_use_ai_operation'
    ) THEN
        RAISE NOTICE 'Function can_use_ai_operation exists - you need to manually add SET search_path = '''' to it';
    END IF;
    
    -- Fix initialize_user_credits if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'initialize_user_credits'
    ) THEN
        RAISE NOTICE 'Function initialize_user_credits exists - you need to manually add SET search_path = '''' to it';
    END IF;
    
    -- Fix update_subscription_status if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'update_subscription_status'
    ) THEN
        RAISE NOTICE 'Function update_subscription_status exists - you need to manually add SET search_path = '''' to it';
    END IF;
END $$;

-- Check if current_subscriptions view exists and needs fixing
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_views
        WHERE schemaname = 'public' AND viewname = 'current_subscriptions'
    ) THEN
        RAISE NOTICE 'View current_subscriptions exists - consider removing SECURITY DEFINER from it';
    END IF;
END $$;

-- ============================================================================
-- STEP 5: Create Missing Functions if Needed
-- ============================================================================

-- Since the linter detected these functions but they're not in source control,
-- here are template implementations with proper security settings.
-- Uncomment and modify these if you need to create them:

/*
-- Template for use_ai_credit trigger function
CREATE OR REPLACE FUNCTION use_ai_credit()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    -- Your implementation here
    RETURN NEW;
END;
$$;

-- Template for can_use_ai_operation function
CREATE OR REPLACE FUNCTION can_use_ai_operation(p_tenant_id UUID)
RETURNS BOOLEAN
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    -- Your implementation here
    RETURN TRUE;
END;
$$;

-- Template for initialize_user_credits function
CREATE OR REPLACE FUNCTION initialize_user_credits(p_tenant_id UUID)
RETURNS VOID
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    -- Your implementation here
END;
$$;

-- Template for update_subscription_status function
CREATE OR REPLACE FUNCTION update_subscription_status(p_tenant_id UUID, p_status TEXT)
RETURNS VOID
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
    -- Your implementation here
END;
$$;
*/

-- ============================================================================
-- Migration Complete
-- ============================================================================

-- Summary of fixes applied:
-- 1. ✅ Added SET search_path = '' to 5 existing functions in source control
-- 2. ✅ Fixed check_and_deduct_credit and get_or_create_tenant if they exist
-- 3. ✅ Enabled RLS on daily_usage_metrics table with proper policies
-- 4. ✅ All schema references now fully qualified with public.
-- 5. ✅ SECURITY DEFINER functions now have proper search_path protection
-- 6. ⚠️  Additional functions reported by linter but not found in source control

-- IMPORTANT: After running this migration, check your production database for:
-- - use_ai_credit
-- - can_use_ai_operation
-- - initialize_user_credits
-- - update_subscription_status
-- - current_subscriptions (view)
-- If these exist, you'll need to manually update them with SET search_path = ''
-- Verification Script for Database Security Fixes
-- Run this BEFORE and AFTER applying the security migration to verify the fixes

-- ============================================================================
-- Check Functions for SET search_path
-- ============================================================================

SELECT 
    n.nspname as schema_name,
    p.proname as function_name,
    CASE 
        WHEN p.proconfig IS NULL OR NOT (p.proconfig::text[] @> ARRAY['search_path=']) THEN '❌ MISSING'
        ELSE '✅ SET'
    END as search_path_status,
    CASE 
        WHEN p.prosecdef THEN '⚠️  SECURITY DEFINER'
        ELSE 'INVOKER'
    END as security_type
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' 
AND p.proname IN (
    'update_updated_at_column',
    'set_completed_at',
    'archive_task_operation',
    'calculate_daily_metrics',
    'trigger_archive_task_operation',
    'check_and_deduct_credit',
    'get_or_create_tenant',
    'use_ai_credit',
    'can_use_ai_operation',
    'initialize_user_credits',
    'update_subscription_status'
)
ORDER BY 
    CASE WHEN p.proconfig IS NULL OR NOT (p.proconfig::text[] @> ARRAY['search_path=']) THEN 0 ELSE 1 END,
    p.proname;

-- ============================================================================
-- Check Views for SECURITY DEFINER
-- ============================================================================

SELECT 
    schemaname,
    viewname,
    CASE 
        WHEN definition ILIKE '%SECURITY DEFINER%' THEN '⚠️  HAS SECURITY DEFINER'
        ELSE '✅ OK'
    END as security_status
FROM pg_views
WHERE schemaname = 'public'
AND viewname = 'current_subscriptions';

-- ============================================================================
-- Check RLS Status on Tables
-- ============================================================================

SELECT 
    schemaname,
    tablename,
    CASE 
        WHEN rowsecurity THEN '✅ ENABLED'
        ELSE '❌ DISABLED'
    END as rls_status,
    CASE 
        WHEN tablename = 'daily_usage_metrics' AND NOT rowsecurity THEN '⚠️  SECURITY RISK - Exposed via PostgREST'
        ELSE ''
    END as notes
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('daily_usage_metrics', 'task_archive', 'tasks', 'tenants', 'api_usage')
ORDER BY 
    CASE WHEN rowsecurity THEN 1 ELSE 0 END,
    tablename;

-- ============================================================================
-- Check RLS Policies on daily_usage_metrics
-- ============================================================================

SELECT 
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE schemaname = 'public'
AND tablename = 'daily_usage_metrics'
ORDER BY policyname;

-- ============================================================================
-- List All Functions Without SET search_path (Potential Security Risks)
-- ============================================================================

SELECT 
    n.nspname as schema_name,
    p.proname as function_name,
    CASE 
        WHEN p.prosecdef THEN 'SECURITY DEFINER'
        ELSE 'SECURITY INVOKER'
    END as security_type,
    '❌ NEEDS FIX' as status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
AND (p.proconfig IS NULL OR NOT (p.proconfig::text[] @> ARRAY['search_path=']))
AND p.prokind = 'f' -- Only functions, not procedures
ORDER BY p.proname;

-- ============================================================================
-- Summary Report
-- ============================================================================

WITH security_summary AS (
    SELECT 
        'Functions without SET search_path' as issue_type,
        COUNT(*) as count
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND (p.proconfig IS NULL OR NOT (p.proconfig::text[] @> ARRAY['search_path=']))
    AND p.prokind = 'f'
    
    UNION ALL
    
    SELECT 
        'Tables without RLS' as issue_type,
        COUNT(*) as count
    FROM pg_tables
    WHERE schemaname = 'public'
    AND NOT rowsecurity
    AND tablename IN ('daily_usage_metrics', 'task_archive', 'tasks', 'tenants', 'api_usage')
    
    UNION ALL
    
    SELECT 
        'SECURITY DEFINER views' as issue_type,
        COUNT(*) as count
    FROM pg_views
    WHERE schemaname = 'public'
    AND definition ILIKE '%SECURITY DEFINER%'
)
SELECT 
    issue_type,
    count,
    CASE 
        WHEN count = 0 THEN '✅ RESOLVED'
        ELSE '❌ NEEDS ATTENTION'
    END as status
FROM security_summary
ORDER BY count DESC;
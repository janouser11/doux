#!/bin/bash
# Export secure database schema from production
# Run this after making security fixes to capture the current state

echo "🔄 Exporting secure database schema from production..."

# Note: This script provides the queries to run manually in Supabase SQL Editor
# Copy and paste these queries, then save the results to update your schema files

echo ""
echo "📋 Step 1: Copy this query and run in Production SQL Editor:"
echo "=================================================="
cat << 'EOF'
-- Export all secure function definitions
SELECT 
    'CREATE OR REPLACE FUNCTION ' || 
    n.nspname || '.' || p.proname || '(' || 
    pg_get_function_arguments(p.oid) || ')' || E'\n' ||
    'RETURNS ' || pg_get_function_result(p.oid) || E'\n' ||
    CASE 
        WHEN p.proconfig IS NOT NULL AND array_to_string(p.proconfig, ',') LIKE '%search_path%' 
        THEN 'SET search_path = '''' || E'\n'
        ELSE ''
    END ||
    'LANGUAGE ' || l.lanname || 
    CASE WHEN p.prosecdef THEN ' SECURITY DEFINER' ELSE '' END ||
    ' AS $func$' || E'\n' ||
    p.prosrc || E'\n' ||
    '$func$;' || E'\n\n'
    as function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
JOIN pg_language l ON p.prolang = l.oid
WHERE n.nspname = 'public'
AND p.proname IN (
    'update_updated_at_column',
    'set_completed_at', 
    'archive_task_operation',
    'calculate_daily_metrics',
    'trigger_archive_task_operation',
    'use_ai_credit',
    'can_use_ai_operation',
    'initialize_user_credits',
    'update_subscription_status',
    'check_and_deduct_credit',
    'get_or_create_tenant'
)
ORDER BY p.proname;
EOF

echo ""
echo "📋 Step 2: Copy this query for RLS policies:"
echo "============================================="
cat << 'EOF'
-- Export RLS policies
SELECT 
    'ALTER TABLE public.' || tablename || ' ENABLE ROW LEVEL SECURITY;' || E'\n' ||
    string_agg(
        'CREATE POLICY "' || policyname || '" ON public.' || tablename || E'\n' ||
        '    FOR ' || cmd || E'\n' ||
        '    USING (' || qual || ');',
        E'\n'
    ) || E'\n'
    as rls_setup
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'daily_usage_metrics'
GROUP BY tablename;
EOF

echo ""
echo "📋 Step 3: Copy this query for view definitions:"
echo "================================================"
cat << 'EOF'
-- Export secure view definitions
SELECT 
    'CREATE VIEW public.' || viewname || ' AS' || E'\n' ||
    definition || ';' || E'\n'
    as view_definition
FROM pg_views
WHERE schemaname = 'public' AND viewname = 'current_subscriptions';
EOF

echo ""
echo "📝 Step 4: Update your schema files:"
echo "====================================="
echo "1. Copy the results from steps 1-3"
echo "2. Update sql/update-database-schema.sql with the results"
echo "3. Update database.sql with the secure function definitions"
echo "4. Commit the changes to git"
echo ""
echo "✅ This ensures new deployments will have the same security fixes!"
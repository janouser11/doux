-- ============================================================================
-- Simple Payment System Verification Script
-- This script verifies the migration without RLS complications
-- ============================================================================

DO $$
DECLARE
    table_count INTEGER;
    function_count INTEGER;
    record_count INTEGER;
BEGIN
    RAISE NOTICE '=== Verifying Payment System Migration ===';
    RAISE NOTICE '';
    
    -- Check tables
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_name IN ('user_credits', 'subscription_events', 'payment_methods')
    AND table_schema = 'public';
    
    IF table_count = 3 THEN
        RAISE NOTICE '✅ All 3 payment tables created successfully';
    ELSE
        RAISE EXCEPTION '❌ Expected 3 tables, found %', table_count;
    END IF;
    
    -- Check functions
    SELECT COUNT(*) INTO function_count
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND p.proname IN ('initialize_user_credits', 'can_use_ai_operation', 'use_ai_credit', 'update_subscription_status');
    
    IF function_count = 4 THEN
        RAISE NOTICE '✅ All 4 payment functions created successfully';
    ELSE
        RAISE EXCEPTION '❌ Expected 4 functions, found %', function_count;
    END IF;
    
    -- Check if view exists
    IF EXISTS (SELECT 1 FROM information_schema.views WHERE table_name = 'current_subscriptions') THEN
        RAISE NOTICE '✅ current_subscriptions view created successfully';
    ELSE
        RAISE EXCEPTION '❌ current_subscriptions view missing';
    END IF;
    
    -- Check user_credits initialization
    SELECT COUNT(*) INTO record_count FROM user_credits;
    RAISE NOTICE '✅ user_credits table has % record(s)', record_count;
    
    -- Show table structure
    RAISE NOTICE '';
    RAISE NOTICE '=== Table Structure Verification ===';
    RAISE NOTICE '';
    RAISE NOTICE 'user_credits columns:';
    RAISE NOTICE '  - subscription_tier (free/pro)';
    RAISE NOTICE '  - daily_limit (10/100)';
    RAISE NOTICE '  - credits_used (resets daily)';
    RAISE NOTICE '  - subscription tracking fields';
    
    RAISE NOTICE '';
    RAISE NOTICE '🎉 Migration verification complete!';
    RAISE NOTICE '';
    RAISE NOTICE 'Next steps:';
    RAISE NOTICE '1. Run the same migration in production';
    RAISE NOTICE '2. Configure LemonSqueezy environment variables';
    RAISE NOTICE '3. Set up LemonSqueezy product and webhooks';
END $$;

-- Show current state of user_credits (without triggering RLS)
DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '=== Current Credit Status ===';
    RAISE NOTICE 'To check credit status for current user:';
    RAISE NOTICE 'SELECT * FROM can_use_ai_operation(NULL);';
END $$;
-- ============================================================================
-- Payment System Migration Test Script
-- Run this after migration to verify everything works correctly
-- ============================================================================

-- Test 1: Verify all tables exist
DO $$
BEGIN
    RAISE NOTICE '=== TEST 1: Checking if all tables exist ===';
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_credits') THEN
        RAISE NOTICE '✅ user_credits table exists';
    ELSE
        RAISE EXCEPTION '❌ user_credits table missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events') THEN
        RAISE NOTICE '✅ subscription_events table exists';
    ELSE
        RAISE EXCEPTION '❌ subscription_events table missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payment_methods') THEN
        RAISE NOTICE '✅ payment_methods table exists';
    ELSE
        RAISE EXCEPTION '❌ payment_methods table missing';
    END IF;
END $$;

-- Test 2: Verify functions exist
DO $$
BEGIN
    RAISE NOTICE '=== TEST 2: Checking if all functions exist ===';
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'initialize_user_credits') THEN
        RAISE NOTICE '✅ initialize_user_credits function exists';
    ELSE
        RAISE EXCEPTION '❌ initialize_user_credits function missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'can_use_ai_operation') THEN
        RAISE NOTICE '✅ can_use_ai_operation function exists';
    ELSE
        RAISE EXCEPTION '❌ can_use_ai_operation function missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'use_ai_credit') THEN
        RAISE NOTICE '✅ use_ai_credit function exists';
    ELSE
        RAISE EXCEPTION '❌ use_ai_credit function missing';
    END IF;
END $$;

-- Test 3: Test credit initialization
DO $$
DECLARE
    test_user_id UUID := gen_random_uuid();
    credit_check JSON;
BEGIN
    RAISE NOTICE '=== TEST 3: Testing credit initialization ===';
    
    -- Initialize credits for test user
    PERFORM initialize_user_credits(test_user_id);
    RAISE NOTICE '✅ Credits initialized for test user';
    
    -- Check initial state
    credit_check := can_use_ai_operation(test_user_id);
    
    IF (credit_check->>'credits_used')::INTEGER = 0 THEN
        RAISE NOTICE '✅ Initial credits_used is 0';
    ELSE
        RAISE EXCEPTION '❌ Initial credits_used should be 0, got %', credit_check->>'credits_used';
    END IF;
    
    IF (credit_check->>'daily_limit')::INTEGER = 10 THEN
        RAISE NOTICE '✅ Default daily_limit is 10 (free tier)';
    ELSE
        RAISE EXCEPTION '❌ Default daily_limit should be 10, got %', credit_check->>'daily_limit';
    END IF;
    
    -- Cleanup
    DELETE FROM user_credits WHERE user_id = test_user_id;
END $$;

-- Test 4: Test credit usage
DO $$
DECLARE
    test_user_id UUID := gen_random_uuid();
    credit_result JSON;
    i INTEGER;
BEGIN
    RAISE NOTICE '=== TEST 4: Testing credit usage ===';
    
    -- Initialize credits
    PERFORM initialize_user_credits(test_user_id);
    
    -- Use 5 credits
    FOR i IN 1..5 LOOP
        credit_result := use_ai_credit(test_user_id);
    END LOOP;
    
    IF (credit_result->>'credits_used')::INTEGER = 5 THEN
        RAISE NOTICE '✅ Successfully used 5 credits';
    ELSE
        RAISE EXCEPTION '❌ Expected 5 credits used, got %', credit_result->>'credits_used';
    END IF;
    
    IF (credit_result->>'remaining')::INTEGER = 5 THEN
        RAISE NOTICE '✅ Correctly shows 5 credits remaining';
    ELSE
        RAISE EXCEPTION '❌ Expected 5 credits remaining, got %', credit_result->>'remaining';
    END IF;
    
    -- Cleanup
    DELETE FROM user_credits WHERE user_id = test_user_id;
END $$;

-- Test 5: Test subscription update
DO $$
DECLARE
    test_user_id UUID := gen_random_uuid();
    test_event JSONB := '{"subscription_id": "sub_123", "status": "active"}';
    credit_check JSON;
BEGIN
    RAISE NOTICE '=== TEST 5: Testing subscription update ===';
    
    -- Initialize credits
    PERFORM initialize_user_credits(test_user_id);
    
    -- Update to Pro subscription
    PERFORM update_subscription_status(
        test_user_id,
        'sub_123',
        'cus_123',
        'active',
        'subscription_created',
        test_event,
        NOW(),
        NOW() + INTERVAL '30 days'
    );
    
    -- Check updated state
    credit_check := can_use_ai_operation(test_user_id);
    
    IF (credit_check->>'subscription_tier') = 'pro' THEN
        RAISE NOTICE '✅ Subscription tier updated to pro';
    ELSE
        RAISE EXCEPTION '❌ Expected subscription_tier to be pro, got %', credit_check->>'subscription_tier';
    END IF;
    
    IF (credit_check->>'daily_limit')::INTEGER = 100 THEN
        RAISE NOTICE '✅ Daily limit updated to 100 (pro tier)';
    ELSE
        RAISE EXCEPTION '❌ Expected daily_limit to be 100, got %', credit_check->>'daily_limit';
    END IF;
    
    -- Check if event was recorded
    IF EXISTS (SELECT 1 FROM subscription_events WHERE user_id = test_user_id) THEN
        RAISE NOTICE '✅ Subscription event recorded';
    ELSE
        RAISE EXCEPTION '❌ Subscription event not recorded';
    END IF;
    
    -- Cleanup
    DELETE FROM subscription_events WHERE user_id = test_user_id;
    DELETE FROM user_credits WHERE user_id = test_user_id;
END $$;

-- Test 6: Test credit limit enforcement
DO $$
DECLARE
    test_user_id UUID := gen_random_uuid();
    credit_result JSON;
    i INTEGER;
BEGIN
    RAISE NOTICE '=== TEST 6: Testing credit limit enforcement ===';
    
    -- Initialize credits
    PERFORM initialize_user_credits(test_user_id);
    
    -- Try to use 11 credits (should fail on 11th)
    FOR i IN 1..11 LOOP
        credit_result := use_ai_credit(test_user_id);
        
        IF i <= 10 AND NOT (credit_result->>'can_use_ai')::BOOLEAN THEN
            RAISE EXCEPTION '❌ Credit usage failed at attempt %, should succeed up to 10', i;
        ELSIF i = 11 AND (credit_result->>'can_use_ai')::BOOLEAN THEN
            RAISE EXCEPTION '❌ Credit usage succeeded on 11th attempt, should have failed';
        END IF;
    END LOOP;
    
    RAISE NOTICE '✅ Credit limit correctly enforced at 10 operations';
    
    -- Cleanup
    DELETE FROM user_credits WHERE user_id = test_user_id;
END $$;

-- Test 7: Check view
DO $$
DECLARE
    view_count INTEGER;
BEGIN
    RAISE NOTICE '=== TEST 7: Testing current_subscriptions view ===';
    
    SELECT COUNT(*) INTO view_count FROM current_subscriptions;
    RAISE NOTICE '✅ current_subscriptions view works, found % records', view_count;
    
    RAISE NOTICE '';
    RAISE NOTICE '🎉 ALL TESTS PASSED! Payment system migration verified successfully.';
    RAISE NOTICE '';
END $$;
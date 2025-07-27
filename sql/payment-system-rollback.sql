-- ============================================================================
-- Doux Payment System Rollback Script
-- This script safely removes all payment system changes
-- ============================================================================

-- IMPORTANT: This will remove all subscription data!
-- Make sure to export any important data before running this rollback

-- ============================================================================
-- PHASE 1: Drop views
-- ============================================================================

DROP VIEW IF EXISTS current_subscriptions CASCADE;

-- ============================================================================
-- PHASE 2: Drop functions
-- ============================================================================

DROP FUNCTION IF EXISTS update_subscription_status(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB, TIMESTAMPTZ, TIMESTAMPTZ) CASCADE;
DROP FUNCTION IF EXISTS use_ai_credit(UUID) CASCADE;
DROP FUNCTION IF EXISTS can_use_ai_operation(UUID) CASCADE;
DROP FUNCTION IF EXISTS initialize_user_credits(UUID) CASCADE;

-- ============================================================================
-- PHASE 3: Drop tables in correct order (respecting foreign keys)
-- ============================================================================

-- Drop payment_methods first (no dependencies)
DROP TABLE IF EXISTS payment_methods CASCADE;

-- Drop subscription_events (no dependencies)
DROP TABLE IF EXISTS subscription_events CASCADE;

-- Drop user_credits last
DROP TABLE IF EXISTS user_credits CASCADE;

-- ============================================================================
-- PHASE 4: Restore original credit checking (if using multi-tenant)
-- ============================================================================

-- Check if we're in multi-tenant mode
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'api_usage') THEN
        -- We're in multi-tenant mode, make sure the original credit function works
        RAISE NOTICE 'Multi-tenant mode detected. Original api_usage table remains intact.';
    END IF;
END $$;

-- ============================================================================
-- Rollback Complete!
-- ============================================================================

-- Summary:
-- ✅ Removed current_subscriptions view
-- ✅ Removed all payment-related functions
-- ✅ Removed payment_methods table
-- ✅ Removed subscription_events table
-- ✅ Removed user_credits table
-- ✅ Original functionality restored

-- The system is now back to its state before the payment migration
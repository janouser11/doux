-- Comprehensive cleanup of all policies that might reference tenant_id
-- Run this BEFORE the migration to clean up any problematic policies

-- Step 1: Find ALL policies that might reference tenant_id
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Step 2: Drop ALL RLS policies on these tables
DO $$ 
DECLARE
    r RECORD;
BEGIN
    -- Drop all policies on tenants table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants' AND table_schema = 'public') THEN
        FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'tenants' AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON tenants', r.policyname);
            RAISE NOTICE 'Dropped policy % on tenants', r.policyname;
        END LOOP;
    END IF;
    
    -- Drop all policies on subscriptions table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscriptions' AND table_schema = 'public') THEN
        FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'subscriptions' AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON subscriptions', r.policyname);
            RAISE NOTICE 'Dropped policy % on subscriptions', r.policyname;
        END LOOP;
    END IF;
    
    -- Drop all policies on subscription_events table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events' AND table_schema = 'public') THEN
        FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'subscription_events' AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON subscription_events', r.policyname);
            RAISE NOTICE 'Dropped policy % on subscription_events', r.policyname;
        END LOOP;
    END IF;
    
    -- Drop all policies on user_credits table (might have tenant_id reference)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_credits' AND table_schema = 'public') THEN
        FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'user_credits' AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON user_credits', r.policyname);
            RAISE NOTICE 'Dropped policy % on user_credits', r.policyname;
        END LOOP;
    END IF;
END $$;

-- Step 3: Check for any views that might reference tenant_id
SELECT 
    viewname,
    definition
FROM pg_views
WHERE schemaname = 'public'
    AND definition LIKE '%tenant_id%';

-- Step 4: Check for any functions that might use auth.jwt() -> tenant_id
SELECT 
    proname AS function_name,
    prosrc AS function_source
FROM pg_proc
WHERE prosrc LIKE '%tenant_id%'
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Step 5: Show current auth.jwt() structure to understand what's available
SELECT auth.jwt();
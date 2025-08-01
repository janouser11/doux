-- Debug migration to identify where tenant_id error is coming from

-- First, let's check what tables already exist
DO $$ 
BEGIN 
    RAISE NOTICE 'Checking existing tables...';
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        RAISE NOTICE 'tenants table already exists';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscriptions') THEN
        RAISE NOTICE 'subscriptions table already exists';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription_events') THEN
        RAISE NOTICE 'subscription_events table already exists';
    END IF;
END $$;

-- Check if there are any existing policies that might reference tenant_id
SELECT 
    schemaname,
    tablename,
    policyname,
    qual
FROM pg_policies 
WHERE qual::text LIKE '%tenant_id%';

-- Check existing table columns
SELECT 
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public'
    AND column_name = 'tenant_id'
ORDER BY table_name;
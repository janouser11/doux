-- Lemon Squeezy Webhook Migration
-- This migration removes the checkout pre-storage hack columns and adds webhook logging
-- Run this in your Supabase SQL Editor

-- 1. Drop existing subscription_events table if it has wrong schema
DROP TABLE IF EXISTS subscription_events CASCADE;

-- 2. Create subscription_events table for webhook logging with correct schema
CREATE TABLE subscription_events (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_type VARCHAR(255) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for querying events
CREATE INDEX idx_subscription_events_created_at ON subscription_events(created_at DESC);
CREATE INDEX idx_subscription_events_event_type ON subscription_events(event_type);

-- 3. Drop checkout_id column from user_credits table (if exists)
ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_id;

-- 4. Drop checkout_created_at column from user_credits table (if exists)
ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_created_at;

-- 5. Drop checkout_id column from subscriptions table (only if table exists)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscriptions') THEN
        ALTER TABLE subscriptions DROP COLUMN IF EXISTS checkout_id;
    END IF;
END $$;

-- 6. Drop the index on checkout_id (if exists)
DROP INDEX IF EXISTS idx_subscriptions_checkout_id;

-- 7. Add helpful comment
COMMENT ON TABLE user_credits IS 'Stores user subscription and credit information. Payment confirmations are handled via Lemon Squeezy webhooks, not manual verification.';

-- 8. Verify the migration worked
SELECT 
    table_name,
    column_name,
    data_type
FROM 
    information_schema.columns
WHERE 
    table_schema = 'public' 
    AND table_name IN ('user_credits', 'subscriptions')
    AND column_name IN ('checkout_id', 'checkout_created_at')
ORDER BY 
    table_name, column_name;

-- Expected result: 0 rows (no checkout columns should exist)
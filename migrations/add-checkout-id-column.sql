-- Add checkout_id column to subscriptions table for redirect-based billing
-- This migration adds the checkout_id column and index for duplicate prevention

-- Add checkout_id column
ALTER TABLE subscriptions 
ADD COLUMN IF NOT EXISTS checkout_id VARCHAR(255) UNIQUE;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_checkout_id ON subscriptions(checkout_id);

-- Update any existing subscriptions to ensure they have the new column
-- (column will be NULL for existing records, which is fine)
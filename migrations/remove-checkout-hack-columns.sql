-- Migration: Remove checkout pre-storage hack columns
-- These columns were part of a flawed implementation that stored checkout IDs before payment
-- The proper webhook-based approach doesn't need these columns

-- Drop the checkout_id column from user_credits table
ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_id;

-- Drop the checkout_created_at column from user_credits table  
ALTER TABLE user_credits 
DROP COLUMN IF EXISTS checkout_created_at;

-- Add comment explaining the webhook-based approach
COMMENT ON TABLE user_credits IS 'Stores user subscription and credit information. Payment confirmations are handled via Lemon Squeezy webhooks, not manual verification.';
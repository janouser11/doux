-- Add customer_portal_url to user_credits table
-- This field stores the Lemon Squeezy customer portal URL for managing subscriptions

ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS customer_portal_url TEXT;
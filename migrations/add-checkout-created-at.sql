-- Add checkout_created_at column to user_credits table
-- This column tracks when a checkout was created to allow cleanup of expired checkouts

ALTER TABLE user_credits 
ADD COLUMN IF NOT EXISTS checkout_created_at TIMESTAMPTZ;

-- Create an index on checkout_created_at for efficient cleanup queries
CREATE INDEX IF NOT EXISTS idx_user_credits_checkout_created_at 
ON user_credits(checkout_created_at) 
WHERE checkout_created_at IS NOT NULL;

-- Update any existing checkout_ids to have a created_at timestamp
UPDATE user_credits 
SET checkout_created_at = updated_at 
WHERE checkout_id IS NOT NULL 
AND checkout_created_at IS NULL;
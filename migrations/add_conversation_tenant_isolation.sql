-- Add tenant isolation to conversations table
ALTER TABLE conversations 
ADD COLUMN IF NOT EXISTS tenant_id UUID;

-- Add additional metadata columns for better conversation management
ALTER TABLE conversations 
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS message_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_message_preview TEXT;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_conversations_tenant_id 
ON conversations(tenant_id);

CREATE INDEX IF NOT EXISTS idx_conversations_updated 
ON conversations(updated_at DESC);

-- Enable Row Level Security
ALTER TABLE conversations 
ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS tenant_conversations ON conversations;

-- Create RLS policy for tenant isolation
-- For now, we'll use a placeholder until multi-tenant is fully implemented
-- This will be updated when NextAuth is integrated
CREATE POLICY tenant_conversations ON conversations
FOR ALL 
USING (true); -- Temporary: allow all access until auth is implemented

-- Update existing conversations to have a default tenant_id (if needed)
-- This is a placeholder and should be removed in production
-- UPDATE conversations SET tenant_id = gen_random_uuid() WHERE tenant_id IS NULL;
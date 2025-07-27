-- Create subscriptions table if it doesn't exist
-- This is needed for the billing status route to work properly
-- Modified to work with multi-tenant architecture using tenant_id instead of auth.users

-- Subscriptions table for Lemon Squeezy integration
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE, -- This will store tenant_id in multi-tenant mode
    lemon_squeezy_subscription_id VARCHAR(255) UNIQUE,
    checkout_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'free' CHECK (status IN ('free', 'active', 'cancelled', 'expired', 'past_due')),
    customer_portal_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for subscriptions table
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_ls_subscription_id ON subscriptions(lemon_squeezy_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_checkout_id ON subscriptions(checkout_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- Enable Row Level Security for subscriptions
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Service role has full access
CREATE POLICY "Service role can manage subscriptions" ON subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- RLS Policy: Allow reading all subscriptions (since we'll filter by tenant_id in the app)
CREATE POLICY "Allow reading subscriptions" ON subscriptions
    FOR SELECT USING (true);

-- Trigger to update the updated_at column for subscriptions
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Initialize subscription records for existing tenants
-- This creates a 'free' subscription for any tenant that doesn't have one
DO $$
BEGIN
    -- Check if tenants table exists (multi-tenant mode)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        INSERT INTO subscriptions (user_id, status)
        SELECT id, 'free'
        FROM tenants
        WHERE NOT EXISTS (
            SELECT 1 FROM subscriptions WHERE subscriptions.user_id = tenants.id
        );
    END IF;
END $$;
-- Create subscriptions table for multi-tenant architecture
-- This replaces the old subscriptions table that referenced auth.users

-- First, create tenants table if it doesn't exist
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes for tenants table
CREATE INDEX IF NOT EXISTS idx_tenants_google_id ON tenants(google_id);
CREATE INDEX IF NOT EXISTS idx_tenants_email ON tenants(email);
CREATE INDEX IF NOT EXISTS idx_tenants_created_at ON tenants(created_at);

-- Enable RLS on tenants
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

-- RLS Policies for tenants table
-- For now, allow authenticated users to read their own tenant data by email
CREATE POLICY "Users can read own tenant data" ON tenants
    FOR SELECT USING (auth.jwt() ->> 'email' = email);

CREATE POLICY "Service role can manage tenants" ON tenants
    FOR ALL USING (auth.role() = 'service_role');

-- Create get_or_create_tenant function
CREATE OR REPLACE FUNCTION get_or_create_tenant(
    p_google_id VARCHAR,
    p_email VARCHAR,
    p_name VARCHAR,
    p_avatar_url TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tenant_id UUID;
BEGIN
    -- Try to find existing tenant
    SELECT id INTO v_tenant_id
    FROM tenants
    WHERE google_id = p_google_id OR email = p_email
    LIMIT 1;
    
    -- If not found, create new tenant
    IF v_tenant_id IS NULL THEN
        INSERT INTO tenants (google_id, email, name, avatar_url)
        VALUES (p_google_id, p_email, p_name, p_avatar_url)
        ON CONFLICT (google_id) DO UPDATE
        SET email = EXCLUDED.email,
            name = EXCLUDED.name,
            avatar_url = EXCLUDED.avatar_url,
            updated_at = NOW()
        RETURNING id INTO v_tenant_id;
    ELSE
        -- Update existing tenant info
        UPDATE tenants
        SET name = p_name,
            avatar_url = COALESCE(p_avatar_url, avatar_url),
            updated_at = NOW()
        WHERE id = v_tenant_id;
    END IF;
    
    RETURN v_tenant_id;
END;
$$;

-- Create trigger for tenants updated_at (function may already exist)
DROP TRIGGER IF EXISTS update_tenants_updated_at ON tenants;
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Now handle the subscriptions table
-- First, rename the old table if it exists (to preserve any existing data)
ALTER TABLE IF EXISTS subscriptions RENAME TO subscriptions_old;

-- Create new subscriptions table that references tenants
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    lemon_squeezy_subscription_id VARCHAR(255) UNIQUE,
    lemon_squeezy_customer_id VARCHAR(255),
    checkout_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'free' CHECK (status IN ('free', 'active', 'cancelled', 'expired', 'past_due', 'trial')),
    plan_name VARCHAR(100),
    customer_portal_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    
    -- Ensure one subscription per tenant
    UNIQUE(tenant_id)
);

-- Indexes for performance
CREATE INDEX idx_subscriptions_tenant_id ON subscriptions(tenant_id);
CREATE INDEX idx_subscriptions_ls_subscription_id ON subscriptions(lemon_squeezy_subscription_id);
CREATE INDEX idx_subscriptions_ls_customer_id ON subscriptions(lemon_squeezy_customer_id);
CREATE INDEX idx_subscriptions_checkout_id ON subscriptions(checkout_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_created_at ON subscriptions(created_at DESC);

-- Enable Row Level Security
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can read their own subscription (via tenant email)
CREATE POLICY "Users can read own subscription" ON subscriptions
    FOR SELECT USING (
        tenant_id IN (
            SELECT id FROM tenants 
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- RLS Policy: Only service role can insert/update/delete
CREATE POLICY "Service role can manage subscriptions" ON subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- Trigger to update the updated_at column
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create subscription_events table for webhook history
CREATE TABLE IF NOT EXISTS subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    success BOOLEAN NOT NULL DEFAULT true,
    error_message TEXT
);

-- Indexes for subscription_events
CREATE INDEX idx_subscription_events_tenant_id ON subscription_events(tenant_id);
CREATE INDEX idx_subscription_events_event_type ON subscription_events(event_type);
CREATE INDEX idx_subscription_events_processed_at ON subscription_events(processed_at DESC);

-- Enable RLS for subscription_events
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Service role only for subscription_events
CREATE POLICY "Service role can manage subscription events" ON subscription_events
    FOR ALL USING (auth.role() = 'service_role');
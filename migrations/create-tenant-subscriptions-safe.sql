-- Safe version of tenant subscriptions migration
-- This version carefully handles existing tables and policies

-- Step 1: Drop any existing RLS policies that might reference tenant_id
DO $$ 
BEGIN
    -- Drop policies on tenants table if it exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        DROP POLICY IF EXISTS "Tenants can read own data" ON tenants;
        DROP POLICY IF EXISTS "Users can read own tenant data" ON tenants;
        DROP POLICY IF EXISTS "Service role can manage tenants" ON tenants;
    END IF;
    
    -- Drop policies on subscriptions table if it exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscriptions') THEN
        DROP POLICY IF EXISTS "Users can read own subscription" ON subscriptions;
        DROP POLICY IF EXISTS "Tenants can read own subscription" ON subscriptions;
        DROP POLICY IF EXISTS "Service role can manage subscriptions" ON subscriptions;
    END IF;
END $$;

-- Step 2: Create tenants table if it doesn't exist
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

-- Create simple RLS policies without tenant_id references
CREATE POLICY "Service role full access tenants" ON tenants
    FOR ALL USING (auth.role() = 'service_role');

-- Step 3: Create get_or_create_tenant function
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

-- Step 4: Handle subscriptions table
-- Rename old table if exists
ALTER TABLE IF EXISTS subscriptions RENAME TO subscriptions_old;

-- Create new subscriptions table
CREATE TABLE subscriptions (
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

-- Create indexes
CREATE INDEX idx_subscriptions_tenant_id ON subscriptions(tenant_id);
CREATE INDEX idx_subscriptions_ls_subscription_id ON subscriptions(lemon_squeezy_subscription_id);
CREATE INDEX idx_subscriptions_ls_customer_id ON subscriptions(lemon_squeezy_customer_id);
CREATE INDEX idx_subscriptions_checkout_id ON subscriptions(checkout_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_created_at ON subscriptions(created_at DESC);

-- Enable RLS
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- Simple RLS policy for service role only
CREATE POLICY "Service role full access subscriptions" ON subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- Step 5: Create subscription_events table
CREATE TABLE IF NOT EXISTS subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    success BOOLEAN NOT NULL DEFAULT true,
    error_message TEXT
);

-- Create indexes
CREATE INDEX idx_subscription_events_tenant_id ON subscription_events(tenant_id);
CREATE INDEX idx_subscription_events_event_type ON subscription_events(event_type);
CREATE INDEX idx_subscription_events_processed_at ON subscription_events(processed_at DESC);

-- Enable RLS
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

-- Simple RLS policy for service role only
CREATE POLICY "Service role full access events" ON subscription_events
    FOR ALL USING (auth.role() = 'service_role');

-- Step 6: Create/update triggers
DROP TRIGGER IF EXISTS update_tenants_updated_at ON tenants;
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
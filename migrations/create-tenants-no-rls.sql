-- Minimal tenant setup without any RLS policies
-- This avoids all JWT-related errors

-- Step 1: Create tenants table
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_tenants_google_id ON tenants(google_id);
CREATE INDEX IF NOT EXISTS idx_tenants_email ON tenants(email);

-- Step 2: Create get_or_create_tenant function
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

-- Step 3: Handle subscriptions table
ALTER TABLE IF EXISTS subscriptions RENAME TO subscriptions_old_backup;

-- Create new subscriptions table
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    lemon_squeezy_subscription_id VARCHAR(255) UNIQUE,
    lemon_squeezy_customer_id VARCHAR(255),
    checkout_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'free',
    plan_name VARCHAR(100),
    customer_portal_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- Create indexes
CREATE INDEX idx_subscriptions_tenant_id ON subscriptions(tenant_id);
CREATE INDEX idx_subscriptions_ls_subscription_id ON subscriptions(lemon_squeezy_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);

-- Step 4: Create subscription_events table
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

-- Step 5: Create triggers
DROP TRIGGER IF EXISTS update_tenants_updated_at ON tenants;
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Step 6: Grant permissions without RLS
GRANT ALL ON tenants TO service_role;
GRANT ALL ON subscriptions TO service_role;
GRANT ALL ON subscription_events TO service_role;

-- Success message
DO $$ 
BEGIN 
    RAISE NOTICE 'Migration completed successfully without RLS policies';
    RAISE NOTICE 'Tables created: tenants, subscriptions, subscription_events';
    RAISE NOTICE 'Function created: get_or_create_tenant';
    RAISE NOTICE 'No RLS policies were created to avoid JWT errors';
END $$;
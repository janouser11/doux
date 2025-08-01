-- Create subscriptions table for multi-tenant architecture
-- This replaces the old subscriptions table that referenced auth.users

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

-- RLS Policy: Tenants can only read their own subscription
CREATE POLICY "Tenants can read own subscription" ON subscriptions
    FOR SELECT USING (tenant_id = auth.jwt() ->> 'tenant_id'::uuid);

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
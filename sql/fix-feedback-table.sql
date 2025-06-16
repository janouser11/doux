-- Fix feedback table for single-user system
-- Run this in your Supabase SQL Editor

-- Drop existing feedback table if it has tenant_id from multi-tenant schema
DROP TABLE IF EXISTS feedback CASCADE;

-- Recreate feedback table for single-user system
CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(50) NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CHECK (type IN ('bug', 'feature', 'general', 'improvement'))
);

-- Create indexes for feedback
CREATE INDEX idx_feedback_type ON feedback (type);
CREATE INDEX idx_feedback_created_at ON feedback (created_at DESC);

-- Enable Row Level Security
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

-- Create policy for feedback (allow all operations for now)
CREATE POLICY "Allow all operations on feedback" ON feedback FOR ALL USING (true);
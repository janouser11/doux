-- Update rate limits for staging environment
-- This script updates the existing check_and_deduct_credit function to support environment-based limits

-- Drop and recreate the function with environment-aware rate limits
DROP FUNCTION IF EXISTS check_and_deduct_credit(UUID, VARCHAR);

-- Function to check and deduct credits with environment-based limits
CREATE OR REPLACE FUNCTION check_and_deduct_credit(
  p_tenant_id UUID,
  p_operation_type VARCHAR(50) DEFAULT 'ai_operation'
) RETURNS JSON AS $$
DECLARE
  current_usage INTEGER;
  daily_limit INTEGER;
  result JSON;
BEGIN
  -- Set daily limit based on environment
  -- Check for staging environment by domain or explicit setting
  IF current_setting('app.environment', true) = 'staging' OR 
     current_setting('request.headers', true)::json->>'host' LIKE '%staging%' OR
     current_setting('request.headers', true)::json->>'host' LIKE '%preview%' THEN
    daily_limit := 100;  -- Staging environment gets 100 operations/day
  ELSE
    daily_limit := 50;   -- Production environment gets 50 operations/day
  END IF;
  
  -- Get current usage for today
  SELECT COALESCE(operations_count, 0) INTO current_usage
  FROM api_usage 
  WHERE tenant_id = p_tenant_id AND date = CURRENT_DATE;
  
  -- Check if limit exceeded
  IF current_usage >= daily_limit THEN
    -- Create admin notification for limit exceeded
    INSERT INTO admin_notifications (tenant_id, type, title, message, metadata)
    VALUES (
      p_tenant_id,
      'credit_limit',
      'Daily Credit Limit Exceeded',
      'User has exceeded daily credit limit of ' || daily_limit || ' operations.',
      json_build_object('current_usage', current_usage, 'limit', daily_limit, 'operation_type', p_operation_type)
    );
    
    RETURN json_build_object(
      'allowed', false,
      'current_usage', current_usage,
      'limit', daily_limit,
      'remaining', 0,
      'message', 'Daily credit limit exceeded. Please try again tomorrow.'
    );
  END IF;
  
  -- Deduct credit (increment usage)
  INSERT INTO api_usage (tenant_id, date, operations_count, last_operation)
  VALUES (p_tenant_id, CURRENT_DATE, 1, NOW())
  ON CONFLICT (tenant_id, date) 
  DO UPDATE SET 
    operations_count = api_usage.operations_count + 1,
    last_operation = NOW();
  
  -- Get updated usage
  current_usage := current_usage + 1;
  
  -- Send warning at 80% usage (dynamic calculation)
  IF current_usage = (daily_limit * 0.8)::INTEGER THEN
    INSERT INTO admin_notifications (tenant_id, type, title, message, metadata)
    VALUES (
      p_tenant_id,
      'credit_limit',
      'Credit Usage Warning',
      'User has used 80% of daily credit limit (' || current_usage || '/' || daily_limit || ').',
      json_build_object('current_usage', current_usage, 'limit', daily_limit, 'warning_threshold', 0.8)
    );
  END IF;
  
  RETURN json_build_object(
    'allowed', true,
    'current_usage', current_usage,
    'limit', daily_limit,
    'remaining', daily_limit - current_usage,
    'message', 'Credit deducted successfully.'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- Setup Archive Functions for Analytics
-- Run this in both staging and production Supabase SQL Editor

-- Function to archive task operations for ML training
CREATE OR REPLACE FUNCTION archive_task_operation(
  p_tenant_id UUID,
  p_original_input TEXT,
  p_parsed_output JSONB,
  p_task_id UUID DEFAULT NULL,
  p_operation_type VARCHAR(50) DEFAULT 'create',
  p_success BOOLEAN DEFAULT true,
  p_error_message TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  archive_id UUID;
BEGIN
  INSERT INTO task_archive (
    tenant_id, 
    original_input, 
    parsed_output, 
    task_id, 
    operation_type, 
    success, 
    error_message
  )
  VALUES (
    p_tenant_id,
    p_original_input,
    p_parsed_output,
    p_task_id,
    p_operation_type,
    p_success,
    p_error_message
  )
  RETURNING id INTO archive_id;
  
  RETURN archive_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate daily metrics (to be run by cron)
CREATE OR REPLACE FUNCTION calculate_daily_metrics(target_date DATE DEFAULT CURRENT_DATE)
RETURNS VOID AS $$
BEGIN
  INSERT INTO daily_usage_metrics (
    date,
    active_users,
    total_tasks_created,
    total_api_operations,
    avg_operations_per_user
  )
  SELECT 
    target_date,
    COUNT(DISTINCT t.id) as active_users,
    COUNT(DISTINCT tasks.id) as total_tasks_created,
    COALESCE(SUM(api_usage.operations_count), 0) as total_api_operations,
    CASE 
      WHEN COUNT(DISTINCT t.id) > 0 
      THEN COALESCE(SUM(api_usage.operations_count), 0)::DECIMAL / COUNT(DISTINCT t.id)
      ELSE 0 
    END as avg_operations_per_user
  FROM tenants t
  LEFT JOIN tasks ON tasks.tenant_id = t.id AND DATE(tasks.created_at) = target_date
  LEFT JOIN api_usage ON api_usage.tenant_id = t.id AND api_usage.date = target_date
  WHERE t.created_at <= target_date + INTERVAL '1 day'
  ON CONFLICT (date) DO UPDATE SET
    active_users = EXCLUDED.active_users,
    total_tasks_created = EXCLUDED.total_tasks_created,
    total_api_operations = EXCLUDED.total_api_operations,
    avg_operations_per_user = EXCLUDED.avg_operations_per_user;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION archive_task_operation TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_daily_metrics TO authenticated;
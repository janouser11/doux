-- ============================================================================
-- ARCHIVE FUNCTIONS ONLY - Simple version to fix missing functions
-- Run this in Supabase SQL Editor for both staging and production
-- ============================================================================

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
  -- Validate operation type
  IF p_operation_type NOT IN ('create', 'update', 'delete', 'query', 'test') THEN
    RAISE EXCEPTION 'Invalid operation_type: %. Must be one of: create, update, delete, query, test', p_operation_type;
  END IF;
  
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
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the main operation
    RAISE WARNING 'Archive operation failed: %', SQLERRM;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate daily metrics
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
    COUNT(DISTINCT CASE WHEN tenants.id IS NOT NULL THEN tenants.id END) as active_users,
    COUNT(DISTINCT CASE WHEN tasks.id IS NOT NULL THEN tasks.id END) as total_tasks_created,
    COUNT(DISTINCT CASE WHEN task_archive.id IS NOT NULL THEN task_archive.id END) as total_api_operations,
    CASE 
      WHEN COUNT(DISTINCT CASE WHEN tenants.id IS NOT NULL THEN tenants.id END) > 0 
      THEN COUNT(DISTINCT CASE WHEN task_archive.id IS NOT NULL THEN task_archive.id END)::DECIMAL / COUNT(DISTINCT CASE WHEN tenants.id IS NOT NULL THEN tenants.id END)
      ELSE 0 
    END as avg_operations_per_user
  FROM tenants
  LEFT JOIN tasks ON tasks.tenant_id = tenants.id AND DATE(tasks.created_at) = target_date
  LEFT JOIN task_archive ON task_archive.tenant_id = tenants.id AND DATE(task_archive.created_at) = target_date
  WHERE tenants.created_at <= target_date + INTERVAL '1 day'
  ON CONFLICT (date) DO UPDATE SET
    active_users = EXCLUDED.active_users,
    total_tasks_created = EXCLUDED.total_tasks_created,
    total_api_operations = EXCLUDED.total_api_operations,
    avg_operations_per_user = EXCLUDED.avg_operations_per_user;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger function for automatic archiving
CREATE OR REPLACE FUNCTION trigger_archive_task_operation()
RETURNS TRIGGER AS $$
DECLARE
  operation_type_value VARCHAR(50);
  original_input_value TEXT;
  tenant_id_value UUID;
BEGIN
  -- Determine operation type
  IF TG_OP = 'INSERT' THEN
    operation_type_value := 'create';
    original_input_value := 'Database trigger: Task created - ' || NEW.title;
    tenant_id_value := NEW.tenant_id;
  ELSIF TG_OP = 'UPDATE' THEN
    operation_type_value := 'update';
    original_input_value := 'Database trigger: Task updated - ' || NEW.title;
    tenant_id_value := NEW.tenant_id;
  ELSIF TG_OP = 'DELETE' THEN
    operation_type_value := 'delete';
    original_input_value := 'Database trigger: Task deleted - ' || OLD.title;
    tenant_id_value := OLD.tenant_id;
  END IF;
  
  -- Archive the operation (use PERFORM to ignore return value)
  PERFORM archive_task_operation(
    COALESCE(tenant_id_value, '00000000-0000-0000-0000-000000000000'::UUID),
    original_input_value,
    jsonb_build_object(
      'action', operation_type_value,
      'task_data', CASE 
        WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD)
        ELSE to_jsonb(NEW)
      END,
      'trigger_source', 'database_trigger',
      'timestamp', NOW()
    ),
    CASE 
      WHEN TG_OP = 'DELETE' THEN OLD.id
      ELSE NEW.id
    END,
    operation_type_value,
    true,
    NULL
  );
  
  -- Return appropriate record
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
  
EXCEPTION
  WHEN OTHERS THEN
    -- Log warning but don't fail the main operation
    RAISE WARNING 'Archive trigger failed: %', SQLERRM;
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    ELSE
      RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on tasks table (bulletproof archiving)
DROP TRIGGER IF EXISTS task_archive_trigger ON tasks;
CREATE TRIGGER task_archive_trigger
  AFTER INSERT OR UPDATE OR DELETE ON tasks
  FOR EACH ROW EXECUTE FUNCTION trigger_archive_task_operation();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION archive_task_operation TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_daily_metrics TO authenticated;

-- Simple test (no complex JSON concatenation)
SELECT archive_task_operation(
  '00000000-0000-0000-0000-000000000000'::UUID,
  'Installation test',
  '{"test": true}'::JSONB,
  NULL,
  'test',
  true,
  NULL
) AS test_result;
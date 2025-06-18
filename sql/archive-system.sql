-- ============================================================================
-- DOUX TASK ARCHIVE SYSTEM
-- This file makes the archive system permanent and bulletproof
-- ============================================================================

-- Ensure archive tables exist (idempotent)
CREATE TABLE IF NOT EXISTS task_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  original_input TEXT NOT NULL,
  parsed_output JSONB NOT NULL,
  task_id UUID,
  operation_type VARCHAR(50) NOT NULL,
  success BOOLEAN NOT NULL DEFAULT true,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  CHECK (operation_type IN ('create', 'update', 'delete', 'query', 'test'))
);

CREATE TABLE IF NOT EXISTS daily_usage_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  active_users INTEGER DEFAULT 0,
  total_tasks_created INTEGER DEFAULT 0,
  total_api_operations INTEGER DEFAULT 0,
  avg_operations_per_user DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  UNIQUE(date)
);

-- Create indexes for performance (idempotent)
CREATE INDEX IF NOT EXISTS idx_task_archive_tenant_id ON task_archive(tenant_id);
CREATE INDEX IF NOT EXISTS idx_task_archive_operation_type ON task_archive(operation_type);
CREATE INDEX IF NOT EXISTS idx_task_archive_created_at ON task_archive(created_at);
CREATE INDEX IF NOT EXISTS idx_task_archive_task_id ON task_archive(task_id);
CREATE INDEX IF NOT EXISTS idx_daily_usage_metrics_date ON daily_usage_metrics(date);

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
    original_input_value := 'Automatic trigger: Task created - ' || NEW.title;
    tenant_id_value := NEW.tenant_id;
  ELSIF TG_OP = 'UPDATE' THEN
    operation_type_value := 'update';
    original_input_value := 'Automatic trigger: Task updated - ' || NEW.title;
    tenant_id_value := NEW.tenant_id;
  ELSIF TG_OP = 'DELETE' THEN
    operation_type_value := 'delete';
    original_input_value := 'Automatic trigger: Task deleted - ' || OLD.title;
    tenant_id_value := OLD.tenant_id;
  END IF;
  
  -- Archive the operation (use PERFORM to ignore return value)
  PERFORM archive_task_operation(
    tenant_id_value,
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
GRANT SELECT, INSERT ON task_archive TO authenticated;
GRANT SELECT, INSERT, UPDATE ON daily_usage_metrics TO authenticated;
GRANT EXECUTE ON FUNCTION archive_task_operation TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_daily_metrics TO authenticated;

-- Add RLS policies for security
ALTER TABLE task_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_usage_metrics ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (if they don't exist)
DO $$
BEGIN
  -- Task archive policy
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'task_archive_isolation' AND tablename = 'task_archive') THEN
    CREATE POLICY task_archive_isolation ON task_archive
      FOR ALL USING (
        tenant_id IN (
          SELECT id FROM tenants WHERE google_id = (auth.jwt() ->> 'sub')
        )
      );
  END IF;
  
  -- Daily metrics policy (read-only for tenant users)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'daily_metrics_read_only' AND tablename = 'daily_usage_metrics') THEN
    CREATE POLICY daily_metrics_read_only ON daily_usage_metrics
      FOR SELECT USING (true);
  END IF;
END
$$;

-- Test the archive system
DO $$
DECLARE
  test_archive_id UUID;
  test_json JSONB;
BEGIN
  -- Build test JSON properly
  test_json := jsonb_build_object(
    'test', true,
    'installation_timestamp', NOW(),
    'environment', 'setup_test'
  );
  
  -- Test archive function
  SELECT archive_task_operation(
    '00000000-0000-0000-0000-000000000000'::UUID,
    'System installation test',
    test_json,
    NULL,
    'test',
    true,
    NULL
  ) INTO test_archive_id;
  
  IF test_archive_id IS NOT NULL THEN
    RAISE NOTICE 'Archive system installed successfully! Test record ID: %', test_archive_id;
    
    -- Clean up test record
    DELETE FROM task_archive WHERE id = test_archive_id;
    RAISE NOTICE 'Test record cleaned up.';
  ELSE
    RAISE WARNING 'Archive system test failed!';
  END IF;
END
$$;
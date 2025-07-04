-- Fix data inconsistency for completed tasks
-- This script fixes tasks that have status='completed' but completed_at is NULL

-- 1. First, see what we're about to fix
SELECT 
    COUNT(*) as tasks_to_fix,
    MIN(updated_at) as oldest_task,
    MAX(updated_at) as newest_task
FROM tasks
WHERE status = 'completed' 
  AND completed_at IS NULL
  AND tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6';

-- 2. Fix the data by setting completed_at to updated_at
UPDATE tasks
SET completed_at = updated_at
WHERE status = 'completed' 
  AND completed_at IS NULL
  AND tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
RETURNING id, title, status, completed_at;

-- 3. Verify the fix
SELECT 
    status,
    COUNT(*) as count,
    COUNT(CASE WHEN completed_at IS NULL THEN 1 END) as null_completed_at
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
GROUP BY status
ORDER BY status;

-- 4. Create a trigger to prevent this in the future
-- This ensures completed_at is always set when status changes to 'completed'
CREATE OR REPLACE FUNCTION set_completed_at()
RETURNS TRIGGER AS $$
BEGIN
    -- If status is being set to 'completed' and completed_at is not set
    IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
        NEW.completed_at = NOW();
    END IF;
    -- If status is being changed from 'completed' to something else
    IF NEW.status != 'completed' AND OLD.status = 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS ensure_completed_at ON tasks;

-- Create the trigger
CREATE TRIGGER ensure_completed_at
BEFORE INSERT OR UPDATE ON tasks
FOR EACH ROW
EXECUTE FUNCTION set_completed_at();
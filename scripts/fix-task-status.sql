-- Fix Task Status Issue
-- This will convert some completed tasks back to inbox status so they appear in the UI

-- First, let's see what we're about to change
SELECT 
    id,
    title,
    status,
    completed_at,
    created_at
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status = 'completed'
ORDER BY completed_at DESC
LIMIT 7;

-- Convert the 7 most recently completed tasks back to inbox status
UPDATE tasks 
SET 
    status = 'inbox',
    completed_at = NULL,
    updated_at = NOW()
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status = 'completed'
AND id IN (
    SELECT id 
    FROM tasks 
    WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
    AND status = 'completed'
    ORDER BY completed_at DESC
    LIMIT 7
)
RETURNING id, title, status;

-- Verify the change
SELECT 
    status,
    COUNT(*) as count
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
GROUP BY status
ORDER BY count DESC;
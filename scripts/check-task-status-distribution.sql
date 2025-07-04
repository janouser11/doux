-- Check Task Status Distribution
-- This will show you why tasks appear in Claude but not in the UI

-- 1. See how many tasks you have in each status
SELECT 
    status,
    COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as percentage
FROM tasks
WHERE tenant_id = (
    -- Get your tenant_id automatically based on recent activity
    SELECT tenant_id 
    FROM tasks 
    WHERE created_at > NOW() - INTERVAL '7 days'
    AND tenant_id IS NOT NULL
    ORDER BY created_at DESC 
    LIMIT 1
)
GROUP BY status
ORDER BY count DESC;

-- 2. Show what the UI sees (only inbox and active tasks)
SELECT 
    'UI View (inbox + active only)' as view_type,
    COUNT(*) as task_count
FROM tasks
WHERE tenant_id = (
    SELECT tenant_id FROM tasks 
    WHERE created_at > NOW() - INTERVAL '7 days'
    AND tenant_id IS NOT NULL
    ORDER BY created_at DESC LIMIT 1
)
AND status IN ('inbox', 'active');

-- 3. Show what Claude sees (ALL tasks)
SELECT 
    'Claude View (all tasks)' as view_type,
    COUNT(*) as task_count
FROM tasks
WHERE tenant_id = (
    SELECT tenant_id FROM tasks 
    WHERE created_at > NOW() - INTERVAL '7 days'
    AND tenant_id IS NOT NULL
    ORDER BY created_at DESC LIMIT 1
);

-- 4. Show recent completed tasks that UI is hiding
SELECT 
    id,
    title,
    status,
    completed_at,
    created_at
FROM tasks
WHERE tenant_id = (
    SELECT tenant_id FROM tasks 
    WHERE created_at > NOW() - INTERVAL '7 days'
    AND tenant_id IS NOT NULL
    ORDER BY created_at DESC LIMIT 1
)
AND status = 'completed'
ORDER BY completed_at DESC
LIMIT 10;

-- 5. Quick fix: Update your most recent completed task to active
-- UNCOMMENT the lines below to run this update
-- UPDATE tasks 
-- SET status = 'active', completed_at = NULL
-- WHERE tenant_id = (
--     SELECT tenant_id FROM tasks 
--     WHERE created_at > NOW() - INTERVAL '7 days'
--     AND tenant_id IS NOT NULL
--     ORDER BY created_at DESC LIMIT 1
-- )
-- AND status = 'completed'
-- ORDER BY completed_at DESC
-- LIMIT 1
-- RETURNING id, title, status;
-- View All My Tasks with Status Breakdown
-- Run this in your Supabase SQL Editor

-- 1. Summary of tasks by status
SELECT 
    status,
    COUNT(*) as count
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
GROUP BY status
ORDER BY 
    CASE status 
        WHEN 'inbox' THEN 1
        WHEN 'active' THEN 2
        WHEN 'completed' THEN 3
        ELSE 4
    END;

-- 2. All non-completed tasks (what your UI shows)
SELECT 
    id,
    title,
    status,
    priority,
    due_date,
    created_at,
    updated_at
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status IN ('inbox', 'active')
ORDER BY 
    CASE priority 
        WHEN 'urgent' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        WHEN 'low' THEN 4
    END,
    created_at ASC;

-- 3. Recently completed tasks (last 10)
SELECT 
    id,
    title,
    status,
    priority,
    completed_at,
    EXTRACT(EPOCH FROM (completed_at - created_at))/3600 as hours_to_complete
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status = 'completed'
AND completed_at IS NOT NULL
ORDER BY completed_at DESC
LIMIT 10;

-- 4. All tasks with full details (paginated)
SELECT 
    id,
    title,
    description,
    status,
    priority,
    due_date,
    created_at,
    updated_at,
    completed_at,
    metadata
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
ORDER BY 
    CASE 
        WHEN status IN ('inbox', 'active') THEN 0
        ELSE 1
    END,
    created_at DESC
LIMIT 20 OFFSET 0; -- Change OFFSET to see more pages

-- 5. Task statistics
SELECT 
    COUNT(*) FILTER (WHERE status = 'completed') as completed_count,
    COUNT(*) FILTER (WHERE status IN ('inbox', 'active')) as active_count,
    COUNT(*) FILTER (WHERE status = 'completed' AND DATE(completed_at) = CURRENT_DATE) as completed_today,
    COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status IN ('inbox', 'active')) as overdue_count,
    COUNT(*) as total_tasks
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6';
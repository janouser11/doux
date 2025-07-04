-- Debug SQL queries to understand why tasks aren't showing in the UI
-- Run these queries in your Supabase SQL editor

-- 1. Check all tasks for your tenant (replace with your actual tenant_id)
-- This shows what Claude sees when you ask "what are all my tasks"
SELECT id, title, status, priority, due_date, created_at, updated_at, tenant_id
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
ORDER BY created_at ASC;

-- 2. Check what the UI would see with default filters (inbox + active only)
-- This is what the TasksView component receives
SELECT id, title, status, priority, due_date, created_at, updated_at
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
  AND status IN ('inbox', 'active')
ORDER BY created_at ASC;

-- 3. Count tasks by status for your tenant
SELECT status, COUNT(*) as count
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
GROUP BY status
ORDER BY status;

-- 4. Check if there are any tasks with NULL or unexpected status values
SELECT id, title, status, created_at
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
  AND (status IS NULL OR status NOT IN ('inbox', 'active', 'completed', 'archived'));

-- 5. Check recent tasks to see their status
SELECT id, title, status, created_at, updated_at
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
ORDER BY created_at DESC
LIMIT 10;

-- 6. Test the exact query the API uses for default view
-- This mimics what happens when no specific view is requested
SELECT *
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
  AND status IN ('inbox', 'active')
ORDER BY created_at ASC
LIMIT 50 OFFSET 0;

-- 7. Check if tasks might be in 'completed' status
SELECT id, title, status, completed_at, created_at
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
  AND status = 'completed'
ORDER BY completed_at DESC
LIMIT 10;

-- 8. Debug: Show all unique statuses in your tasks
SELECT DISTINCT status
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE';

-- 9. Test what "today" view would return
-- Tasks due today OR completed today
SELECT id, title, status, due_date, completed_at
FROM tasks
WHERE tenant_id = 'YOUR_TENANT_ID_HERE'
  AND (
    (due_date >= CURRENT_DATE AND due_date < CURRENT_DATE + INTERVAL '1 day' AND status != 'archived')
    OR
    (status = 'completed' AND completed_at >= CURRENT_DATE AND completed_at < CURRENT_DATE + INTERVAL '1 day')
  );

-- 10. Check if your tenant_id is correct
-- This shows all unique tenant_ids in the database
SELECT DISTINCT tenant_id, COUNT(*) as task_count
FROM tasks
GROUP BY tenant_id
ORDER BY task_count DESC;
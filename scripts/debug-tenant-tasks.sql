-- Debug Multi-Tenant Task Visibility Issues
-- Run each query separately to understand the data

-- 1. First, let's see what tenant_ids exist and how many tasks each has
SELECT 
    tenant_id,
    COUNT(*) as task_count,
    MIN(created_at) as first_task,
    MAX(created_at) as last_task
FROM tasks
GROUP BY tenant_id
ORDER BY task_count DESC;

-- 2. Check your user's tenant_id from the users table
-- Replace 'your-email@example.com' with your actual email
SELECT 
    id as user_id,
    email,
    tenant_id,
    created_at
FROM auth.users
WHERE email = 'your-email@example.com';

-- 3. Look at recent tasks across ALL tenants to see if they're being created
SELECT 
    id,
    title,
    status,
    tenant_id,
    created_at,
    user_id
FROM tasks
ORDER BY created_at DESC
LIMIT 20;

-- 4. Check if there's a mismatch between user tenant_id and task tenant_id
-- This query shows tasks that might be "orphaned" from their users
SELECT 
    t.id,
    t.title,
    t.tenant_id as task_tenant_id,
    u.tenant_id as user_tenant_id,
    t.created_at,
    CASE 
        WHEN t.tenant_id = u.tenant_id THEN 'MATCH'
        ELSE 'MISMATCH'
    END as tenant_match
FROM tasks t
LEFT JOIN auth.users u ON t.user_id = u.id
WHERE t.created_at > NOW() - INTERVAL '1 day'
ORDER BY t.created_at DESC;

-- 5. Check today's tasks for a specific tenant
-- Replace 'your-tenant-id-here' with the actual tenant_id from query #2
SELECT 
    id,
    title,
    status,
    due_date,
    created_at
FROM tasks
WHERE tenant_id = 'your-tenant-id-here'
  AND (
    -- Tasks due today
    (due_date >= CURRENT_DATE AND due_date < CURRENT_DATE + INTERVAL '1 day')
    OR
    -- Tasks completed today
    (status = 'completed' AND completed_at >= CURRENT_DATE AND completed_at < CURRENT_DATE + INTERVAL '1 day')
  )
ORDER BY created_at DESC;
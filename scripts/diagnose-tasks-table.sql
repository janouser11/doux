-- Diagnostic Query to Check Tasks Table Structure and Data
-- Run this in your Supabase SQL Editor

-- 1. Check if tenant_id column exists
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'tasks' 
  AND column_name = 'tenant_id';

-- 2. Show ALL columns in tasks table
SELECT 
    ordinal_position,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'tasks'
ORDER BY ordinal_position;

-- 3. Count total tasks
SELECT COUNT(*) as total_tasks FROM tasks;

-- 4. Show sample of recent tasks (without tenant_id reference)
SELECT 
    id,
    title,
    status,
    created_at,
    updated_at
FROM tasks
ORDER BY created_at DESC
LIMIT 5;

-- 5. Check if there are any tasks with NULL user_id
SELECT COUNT(*) as tasks_with_null_user_id 
FROM tasks 
WHERE user_id IS NULL;

-- 6. Check tasks by tenant_id (if column exists)
-- This shows distribution of tasks by tenant
SELECT 
    tenant_id,
    COUNT(*) as task_count
FROM tasks
GROUP BY tenant_id
ORDER BY task_count DESC;

-- 7. Check for tasks with NULL tenant_id
SELECT COUNT(*) as tasks_with_null_tenant_id
FROM tasks
WHERE tenant_id IS NULL;

-- 8. Show sample of tasks with their tenant_id
SELECT 
    id,
    title,
    status,
    tenant_id,
    created_at
FROM tasks
ORDER BY created_at DESC
LIMIT 10;
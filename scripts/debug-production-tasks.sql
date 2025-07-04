-- Debug Production Task Display Issue
-- Run this in your Production Supabase SQL Editor

-- 1. Get exact counts by status (should match what you found: 35 active)
SELECT 
    status,
    COUNT(*) as count
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
GROUP BY status
ORDER BY status;

-- 2. Get the FIRST 5 inbox/active tasks (what might be showing in UI)
SELECT 
    ROW_NUMBER() OVER (ORDER BY created_at ASC) as display_order,
    id,
    title,
    status,
    priority,
    created_at
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status IN ('inbox', 'active')
ORDER BY created_at ASC
LIMIT 5;

-- 3. Get tasks 6-10 to see what's NOT showing
SELECT 
    ROW_NUMBER() OVER (ORDER BY created_at ASC) as display_order,
    id,
    title,
    status,
    priority,
    created_at
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status IN ('inbox', 'active')
ORDER BY created_at ASC
LIMIT 5 OFFSET 5;

-- 4. Check if there's any pagination in the API response
-- This simulates what the API might be doing
SELECT 
    COUNT(*) as total_active_tasks,
    COUNT(*) > 50 as would_paginate
FROM tasks
WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
AND status IN ('inbox', 'active');

-- 5. Check for any unusual patterns in the first 50 tasks
SELECT 
    status,
    COUNT(*) as count
FROM (
    SELECT * FROM tasks
    WHERE tenant_id = '28392078-658f-4ba9-9824-737a42fd11a6'
    ORDER BY created_at ASC
    LIMIT 50
) first_50_tasks
GROUP BY status;
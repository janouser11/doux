#!/usr/bin/env npx tsx

/**
 * Test UI filtering logic to understand why tasks aren't showing
 * This simulates what happens in the UI components
 */

import { isToday } from 'date-fns';

// Simulate some test data with different scenarios
const testTasks = [
  // Active tasks with tenant
  { id: '1', title: 'Task 1', status: 'inbox', priority: 'high', tenant_id: 'tenant-a', completed_at: null },
  { id: '2', title: 'Task 2', status: 'active', priority: 'medium', tenant_id: 'tenant-a', completed_at: null },
  { id: '3', title: 'Task 3', status: 'inbox', priority: 'low', tenant_id: 'tenant-b', completed_at: null },
  
  // Completed tasks
  { id: '4', title: 'Task 4', status: 'completed', priority: 'high', tenant_id: 'tenant-a', completed_at: new Date().toISOString() }, // Today
  { id: '5', title: 'Task 5', status: 'completed', priority: 'medium', tenant_id: 'tenant-a', completed_at: '2025-06-01T10:00:00Z' }, // Old
  
  // Archived task
  { id: '6', title: 'Task 6', status: 'archived', priority: 'low', tenant_id: 'tenant-a', completed_at: null },
  
  // Task without tenant
  { id: '7', title: 'Task 7', status: 'inbox', priority: 'medium', tenant_id: null, completed_at: null },
];

function simulateTasksViewFiltering(tasks: any[], currentUserTenant?: string) {
  console.log(`\n🔍 Simulating TasksView filtering for tenant: ${currentUserTenant || 'none'}`);
  console.log('─'.repeat(60));
  
  // Step 1: API would filter by tenant (simulating what happens in the backend)
  let apiFilteredTasks = tasks;
  if (currentUserTenant) {
    apiFilteredTasks = tasks.filter(t => t.tenant_id === currentUserTenant);
    console.log(`📡 API returns ${apiFilteredTasks.length} tasks after tenant filtering`);
  } else {
    console.log(`📡 API returns all ${apiFilteredTasks.length} tasks (no tenant filtering)`);
  }
  
  // Step 2: TasksView component filters (lines 140-146 in TasksView.tsx)
  const activeTasks = apiFilteredTasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'archived'
  );
  
  const completedToday = apiFilteredTasks.filter(
    (task) =>
      task.status === 'completed' && 
      task.completed_at && 
      isToday(new Date(task.completed_at))
  );
  
  console.log(`\n🖥️  TasksView displays:`);
  console.log(`   Active tasks (inbox/active): ${activeTasks.length}`);
  console.log(`   Completed today: ${completedToday.length}`);
  console.log(`   Total visible: ${activeTasks.length + completedToday.length}`);
  
  if (activeTasks.length > 0) {
    console.log(`\n📋 Active tasks shown:`);
    activeTasks.forEach(t => {
      console.log(`   - [${t.status}] ${t.title} (tenant: ${t.tenant_id || 'none'})`);
    });
  }
  
  if (completedToday.length > 0) {
    console.log(`\n✅ Completed today:`);
    completedToday.forEach(t => {
      console.log(`   - ${t.title}`);
    });
  }
  
  return { activeTasks, completedToday };
}

// Test different scenarios
console.log('🧪 Testing UI Filtering Logic\n');

// Scenario 1: User logged in as tenant-a
simulateTasksViewFiltering(testTasks, 'tenant-a');

// Scenario 2: User logged in as tenant-b
simulateTasksViewFiltering(testTasks, 'tenant-b');

// Scenario 3: No tenant filtering (old behavior)
simulateTasksViewFiltering(testTasks);

console.log('\n\n💡 Key Insights:');
console.log('1. The backend API filters tasks by tenant_id BEFORE sending to frontend');
console.log('2. TasksView then filters to show only active + today\'s completed tasks');
console.log('3. If your session tenant_id doesn\'t match the task tenant_id, you won\'t see the tasks');
console.log('\n🔧 Solution: Make sure you\'re logged in with the correct tenant account');
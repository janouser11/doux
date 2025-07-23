#!/usr/bin/env npx tsx

/**
 * Debug script to understand why tasks aren't showing in UI
 * Run with: npx tsx scripts/debug-task-visibility.ts
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';
import { isToday } from 'date-fns';

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing required environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function debugTasks() {
  console.log('🔍 Debugging Task Visibility Issue\n');

  // 1. Get ALL tasks from database
  const { data: allTasks, error } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching tasks:', error);
    return;
  }

  console.log(`📊 Total tasks in database: ${allTasks?.length || 0}\n`);

  // Check tenant_id distribution
  const tenantIds = new Set(allTasks?.map(t => t.tenant_id) || []);
  console.log(`🏢 Unique tenant IDs: ${tenantIds.size}`);
  if (tenantIds.size > 1) {
    console.log('   Tenant IDs found:');
    tenantIds.forEach(id => {
      const count = allTasks?.filter(t => t.tenant_id === id).length || 0;
      console.log(`   - ${id || 'null'}: ${count} tasks`);
    });
  }
  console.log('');

  // 2. Group tasks by status
  const tasksByStatus = allTasks?.reduce((acc, task) => {
    acc[task.status] = (acc[task.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  console.log('📈 Tasks by status:');
  Object.entries(tasksByStatus).forEach(([status, count]) => {
    console.log(`   ${status}: ${count}`);
  });
  console.log('');

  // 3. Check what the UI would show (mimicking TasksView logic)
  const activeTasks = allTasks?.filter(
    (task) => task.status !== 'completed' && task.status !== 'archived'
  ) || [];
  
  const completedToday = allTasks?.filter(
    (task) =>
      task.status === 'completed' && 
      task.completed_at && 
      isToday(new Date(task.completed_at))
  ) || [];

  console.log('🖥️  What TasksView would show:');
  console.log(`   Active tasks (inbox/active): ${activeTasks.length}`);
  console.log(`   Completed today: ${completedToday.length}`);
  console.log(`   Total visible: ${activeTasks.length + completedToday.length}\n`);

  // Check tenant distribution of active tasks
  console.log('🏢 Active tasks by tenant:');
  const activeByTenant = activeTasks.reduce((acc, task) => {
    const tid = task.tenant_id || 'null';
    acc[tid] = (acc[tid] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  Object.entries(activeByTenant).forEach(([tid, count]) => {
    console.log(`   ${tid}: ${count} tasks`);
  });
  console.log('');

  // 4. Show some sample tasks
  console.log('📝 Sample active tasks:');
  activeTasks.slice(0, 5).forEach((task, i) => {
    console.log(`   ${i + 1}. [${task.status}] ${task.title} (priority: ${task.priority}, tenant: ${task.tenant_id?.substring(0, 8)}...)`);
  });

  if (activeTasks.length === 0) {
    console.log('   ❌ No active tasks found!');
  }

  console.log('\n📝 Sample completed tasks (all time):');
  const completedTasks = allTasks?.filter(t => t.status === 'completed') || [];
  completedTasks.slice(0, 5).forEach((task, i) => {
    console.log(`   ${i + 1}. ${task.title} (completed: ${task.completed_at})`);
  });

  // 5. Check for archived tasks
  const archivedTasks = allTasks?.filter(t => t.status === 'archived') || [];
  if (archivedTasks.length > 0) {
    console.log(`\n📦 Found ${archivedTasks.length} archived tasks`);
  }

  // 6. Recommendations
  console.log('\n💡 Recommendations:');
  if (activeTasks.length === 0 && completedTasks.length > 0) {
    console.log('   - All tasks are completed. The UI only shows active tasks and today\'s completed tasks.');
    console.log('   - To see completed tasks, they need to be completed TODAY.');
  }
  if (archivedTasks.length > 0) {
    console.log('   - Archived tasks are never shown in the UI.');
  }
  if (activeTasks.length > 0) {
    console.log('   - There are active tasks that should be visible. Check if the UI is loading correctly.');
  }
}

debugTasks().catch(console.error);
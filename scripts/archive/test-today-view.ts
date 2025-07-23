#!/usr/bin/env node
import { config } from 'dotenv';
import { resolve } from 'path';

// Load env from the correct path
config({ path: resolve(__dirname, '../.env.local') });

import { TaskService } from '../src/lib/db';

async function testTodayView() {
  console.log('Testing getTasks with view=today...\n');

  try {
    // Test with the same tenant ID from production
    const tenantId = '28392078-658f-4ba9-9824-737a42fd11a6';
    
    // Test today view
    const todayResult = await TaskService.getTasks({ view: 'today' }, tenantId);
    console.log(`Today view returned ${todayResult.tasks.length} tasks:`);
    
    // Group tasks by status for better visibility
    const tasksByStatus = todayResult.tasks.reduce((acc, task) => {
      if (!acc[task.status]) acc[task.status] = [];
      acc[task.status].push(task);
      return acc;
    }, {} as Record<string, typeof todayResult.tasks>);

    for (const [status, tasks] of Object.entries(tasksByStatus)) {
      console.log(`\n${status.toUpperCase()} (${tasks.length}):`);
      tasks.forEach(task => {
        const dueInfo = task.due_date ? ` - Due: ${new Date(task.due_date).toLocaleDateString()}` : '';
        console.log(`  - ${task.title}${dueInfo}`);
      });
    }

    // Compare with all view
    console.log('\n\n--- Comparison with ALL view ---');
    const allResult = await TaskService.getTasks({ view: 'all' }, tenantId);
    console.log(`All view returned ${allResult.tasks.length} tasks`);

    // Show what was filtered out
    const todayTaskIds = new Set(todayResult.tasks.map(t => t.id));
    const filteredOut = allResult.tasks.filter(t => !todayTaskIds.has(t.id));
    
    console.log(`\nTasks filtered out in today view (${filteredOut.length}):`);
    filteredOut.forEach(task => {
      console.log(`  - ${task.title} (status: ${task.status})`);
    });

  } catch (error) {
    console.error('Error testing today view:', error);
  }
}

testTodayView();
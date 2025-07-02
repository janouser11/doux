/**
 * Test for the today view fix
 * Ensures that the today view shows all active tasks, not just tasks due today
 */

import { TaskService } from '@/lib/db';
import { Task } from '@/types';
import { supabaseAdmin } from '@/lib/supabase';

// Test tenant ID (same as production)
const TEST_TENANT_ID = '28392078-658f-4ba9-9824-737a42fd11a6';

describe('getTasks - today view fix', () => {
  beforeEach(async () => {
    // Clear any existing tasks for this tenant
    await supabaseAdmin.from('tasks').delete().eq('tenant_id', TEST_TENANT_ID);
  });

  afterEach(async () => {
    // Clean up test data
    await supabaseAdmin.from('tasks').delete().eq('tenant_id', TEST_TENANT_ID);
  });

  it('should show all active tasks in today view, not just tasks due today', async () => {
    // Create test tasks with various states
    const testTasks = [
      // Active tasks without due dates (should show)
      {
        title: 'Active task 1',
        status: 'inbox',
        priority: 'medium',
        tenant_id: TEST_TENANT_ID,
      },
      {
        title: 'Active task 2',
        status: 'active',
        priority: 'high',
        tenant_id: TEST_TENANT_ID,
      },
      // Task with past due date (should show)
      {
        title: 'Overdue task',
        status: 'inbox',
        priority: 'urgent',
        due_date: '2025-06-27T23:59:59Z',
        tenant_id: TEST_TENANT_ID,
      },
      // Task due today (should show)
      {
        title: 'Due today',
        status: 'inbox',
        priority: 'high',
        due_date: new Date().toISOString(),
        tenant_id: TEST_TENANT_ID,
      },
      // Completed task (should NOT show unless completed today)
      {
        title: 'Old completed task',
        status: 'completed',
        priority: 'low',
        completed_at: '2025-06-01T12:00:00Z',
        tenant_id: TEST_TENANT_ID,
      },
      // Task completed today (should show)
      {
        title: 'Completed today',
        status: 'completed',
        priority: 'medium',
        completed_at: new Date().toISOString(),
        tenant_id: TEST_TENANT_ID,
      },
      // Archived task (should NEVER show)
      {
        title: 'Archived task',
        status: 'archived',
        priority: 'low',
        tenant_id: TEST_TENANT_ID,
      },
    ];

    // Insert test tasks
    const { error: insertError } = await supabaseAdmin.from('tasks').insert(testTasks);

    if (insertError) {
      throw new Error(`Failed to insert test tasks: ${insertError.message}`);
    }

    // Test today view
    const result = await TaskService.getTasks({ view: 'today' }, TEST_TENANT_ID);

    // Verify results
    expect(result.tasks).toBeDefined();
    expect(result.tasks.length).toBe(5); // Should show 4 active/inbox tasks + 1 completed today

    // Check that we got the right tasks
    const taskTitles = result.tasks.map((t) => t.title);
    expect(taskTitles).toContain('Active task 1');
    expect(taskTitles).toContain('Active task 2');
    expect(taskTitles).toContain('Overdue task');
    expect(taskTitles).toContain('Due today');
    expect(taskTitles).toContain('Completed today');

    // Should NOT contain
    expect(taskTitles).not.toContain('Old completed task');
    expect(taskTitles).not.toContain('Archived task');
  });

  it('should handle edge case with no active tasks', async () => {
    // Create only completed and archived tasks
    const testTasks = [
      {
        title: 'Old completed task',
        status: 'completed',
        priority: 'low',
        completed_at: '2025-06-01T12:00:00Z',
        tenant_id: TEST_TENANT_ID,
      },
      {
        title: 'Archived task',
        status: 'archived',
        priority: 'low',
        tenant_id: TEST_TENANT_ID,
      },
    ];

    await supabaseAdmin.from('tasks').insert(testTasks);

    const result = await TaskService.getTasks({ view: 'today' }, TEST_TENANT_ID);

    expect(result.tasks).toBeDefined();
    expect(result.tasks.length).toBe(0); // No tasks should show
  });
});

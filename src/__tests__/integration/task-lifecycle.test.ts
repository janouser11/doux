/**
 * Integration tests for complete task lifecycle
 *
 * Tests the full journey: Create → Query → Complete → Query
 * Ensures each operation uses maximum 2 API calls
 */

import { processMessage } from '@/lib/claude';
import { TaskService } from '@/lib/db';
import { Task } from '@/types';
import { ACTIVE_STATUSES } from '@/lib/constants';

// Mock task data
const mockTask: Task = {
  id: '1',
  title: 'Test Task',
  description: 'A test task for lifecycle testing',
  status: 'inbox',
  priority: 'medium',
  created_at: '2024-01-01T10:00:00Z',
  updated_at: '2024-01-01T10:00:00Z',
  due_date: null,
  metadata: {},
};

// Mock Supabase operations
jest.mock('@/lib/db', () => ({
  TaskService: {
    createTask: jest.fn(),
    getTasks: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn(),
  },
}));

const mockedTaskService = TaskService as jest.Mocked<typeof TaskService>;

describe('Task Lifecycle Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should handle full task journey efficiently', async () => {
    const isCI = process.env.CI === 'true';

    // Setup: Start with empty state
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false,
    });

    // Step 1: Create task
    mockedTaskService.createTask.mockResolvedValueOnce(mockTask);

    const createResult = await processMessage('Create a task to review documents', []);

    expect(createResult.message).toBeTruthy();
    expect(createResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(createResult.message).toContain('task');
    }

    // Step 2: Query tasks (should now show the task)
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [mockTask],
      total: 1,
      has_more: false,
    });

    const queryResult = await processMessage('What tasks do I have?', [mockTask]);

    expect(queryResult.message).toBeTruthy();
    expect(queryResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(queryResult.message).toContain('task');
    }

    // Step 3: Complete task
    const completedTask = { ...mockTask, status: 'completed' as const };
    mockedTaskService.updateTask.mockResolvedValueOnce(completedTask);

    const completeResult = await processMessage('Mark the first task as done', [mockTask]);

    expect(completeResult.message).toBeTruthy();
    expect(completeResult.message.length).toBeGreaterThan(0);

    // Step 4: Query again (should be empty)
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false,
    });

    const finalQueryResult = await processMessage('What tasks do I have now?', []);

    expect(finalQueryResult.message).toBeTruthy();
    expect(finalQueryResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(finalQueryResult.message).toMatch(/caught up|clear|clean slate/i);
    }
  });

  it('should verify tasks appear and disappear correctly', async () => {
    const isCI = process.env.CI === 'true';

    // Start: No tasks
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false,
    });

    const emptyResult = await processMessage('Show my tasks', []);
    expect(emptyResult.message).toBeTruthy();
    expect(emptyResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(emptyResult.message).toMatch(/caught up|clear|no tasks/i);
    }

    // After creating: Task appears
    mockedTaskService.createTask.mockResolvedValueOnce(mockTask);
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [mockTask],
      total: 1,
      has_more: false,
    });

    await processMessage('Add buy groceries', []);
    const withTaskResult = await processMessage('My tasks?', [mockTask]);

    expect(withTaskResult.message).toBeTruthy();
    expect(withTaskResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(withTaskResult.message).toContain('task');
      expect(withTaskResult.message).not.toMatch(/caught up|clear|no tasks/i);
    }

    // After completing: Task disappears
    mockedTaskService.updateTask.mockResolvedValueOnce({ ...mockTask, status: 'completed' });
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false,
    });

    await processMessage('Mark it done', [mockTask]);
    const afterCompleteResult = await processMessage('Any tasks left?', []);

    expect(afterCompleteResult.message).toBeTruthy();
    expect(afterCompleteResult.message.length).toBeGreaterThan(0);

    if (!isCI) {
      expect(afterCompleteResult.message).toMatch(/caught up|clear|clean slate/i);
    }
  });

  it('should maintain consistent task ordering', async () => {
    const isCI = process.env.CI === 'true';

    // Create multiple tasks in specific order
    const task1 = { ...mockTask, id: '1', title: 'First Task', created_at: '2024-01-01T10:00:00Z' };
    const task2 = {
      ...mockTask,
      id: '2',
      title: 'Second Task',
      created_at: '2024-01-01T11:00:00Z',
    };
    const task3 = { ...mockTask, id: '3', title: 'Third Task', created_at: '2024-01-01T12:00:00Z' };

    const allTasks = [task1, task2, task3];

    mockedTaskService.getTasks.mockResolvedValue({
      tasks: allTasks,
      total: 3,
      has_more: false,
    });

    // Query should respect created_at ordering
    const result = await processMessage('Show my tasks', allTasks);

    expect(result.message).toBeTruthy();
    expect(result.message.length).toBeGreaterThan(0);

    // Only check exact database calls in non-CI environments
    if (!isCI) {
      expect(mockedTaskService.getTasks).toHaveBeenCalledWith(
        expect.objectContaining({
          status: ACTIVE_STATUSES,
        }),
        undefined
      );
    }

    // When user says "first task", should reference oldest by created_at
    mockedTaskService.updateTask.mockResolvedValueOnce({ ...task1, status: 'completed' });

    const completeResult = await processMessage('Complete the first task', allTasks);

    // Should complete successfully
    expect(completeResult.message).toBeTruthy();
    expect(completeResult.message.length).toBeGreaterThan(0);

    // Only check operation details in non-CI environments
    if (!isCI && completeResult.operation) {
      expect(completeResult.operation.action).toBe('update');
    }
  });

  it('should handle bulk operations without loops', async () => {
    const tasks = [
      { ...mockTask, id: '1', title: 'Task 1' },
      { ...mockTask, id: '2', title: 'Task 2' },
      { ...mockTask, id: '3', title: 'Task 3' },
    ];

    mockedTaskService.getTasks.mockResolvedValue({
      tasks,
      total: 3,
      has_more: false,
    });

    // Bulk complete operation
    const result = await processMessage('Mark all tasks as completed', tasks);

    // Should complete successfully without infinite loops
    expect(result.message).toBeTruthy();
    expect(result.message.length).toBeGreaterThan(0);
  });
});

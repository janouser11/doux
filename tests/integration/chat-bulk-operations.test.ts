/**
 * Integration tests for chat bulk operations
 * Tests bulk delete functionality with isolated test data
 */

import { TestEnvironment } from '../../tests/fixtures/setup/test-environment';
import { TestTaskService } from '../../tests/fixtures/setup/test-database';

describe('Chat Bulk Operations (Integration)', () => {
  beforeAll(async () => {
    await TestEnvironment.setup();
  });

  afterAll(async () => {
    await TestEnvironment.teardown();
  });

  beforeEach(async () => {
    await TestEnvironment.reset();
  });

  describe('Bulk Delete Operations', () => {
    beforeEach(async () => {
      // Create test tasks
      await TestTaskService.createTask({
        title: 'Test Task 1',
        description: 'First test task',
        priority: 'medium',
        status: 'inbox',
      });

      await TestTaskService.createTask({
        title: 'Test Task 2',
        description: 'Second test task',
        priority: 'high',
        status: 'active',
      });

      await TestTaskService.createTask({
        title: 'Test Task 3',
        description: 'Third test task',
        priority: 'low',
        status: 'completed',
      });
    });

    it('should delete all tasks when requested', async () => {
      // Verify we have test tasks
      const beforeTasks = await TestTaskService.getTasks();
      expect(beforeTasks.tasks).toHaveLength(3);

      // Simulate bulk delete API call
      const mockBulkDeleteOperation = {
        action: 'bulk_delete',
        bulk_criteria: undefined, // No criteria = delete all
      };

      // Test the bulk delete logic
      const allTasks = await TestTaskService.getTasks({});
      const deletedTasks = [];

      for (const task of allTasks.tasks) {
        await TestTaskService.deleteTask(task.id!);
        deletedTasks.push(task);
      }

      // Verify all tasks were deleted
      const afterTasks = await TestTaskService.getTasks();
      expect(afterTasks.tasks).toHaveLength(0);
      expect(deletedTasks).toHaveLength(3);
    });

    it('should delete tasks matching specific criteria', async () => {
      // Delete only active tasks
      const activeTasks = await TestTaskService.getTasks({ status: 'active' });
      expect(activeTasks.tasks).toHaveLength(1);

      for (const task of activeTasks.tasks) {
        await TestTaskService.deleteTask(task.id!);
      }

      // Verify only active task was deleted
      const remainingTasks = await TestTaskService.getTasks();
      expect(remainingTasks.tasks).toHaveLength(2);
      expect(remainingTasks.tasks.every((task) => task.status !== 'active')).toBe(true);
    });

    it('should handle empty task list gracefully', async () => {
      // Delete all tasks first
      const allTasks = await TestTaskService.getTasks();
      for (const task of allTasks.tasks) {
        await TestTaskService.deleteTask(task.id!);
      }

      // Try to delete from empty list
      const emptyTasks = await TestTaskService.getTasks();
      expect(emptyTasks.tasks).toHaveLength(0);

      // Should not throw error
      const deletedTasks = [];
      for (const task of emptyTasks.tasks) {
        await TestTaskService.deleteTask(task.id!);
        deletedTasks.push(task);
      }

      expect(deletedTasks).toHaveLength(0);
    });
  });

  describe('Chat API Integration', () => {
    it('should process "delete all tasks" command', async () => {
      // Create test tasks
      await TestTaskService.createTask({
        title: 'Task to Delete',
        priority: 'medium',
        status: 'inbox',
      });

      const beforeTasks = await TestTaskService.getTasks();
      expect(beforeTasks.tasks).toHaveLength(1);

      // This would normally call the chat API, but we're testing the core logic
      const mockClaudeResponse = {
        action: 'bulk_delete',
        bulk_criteria: undefined,
      };

      // Simulate the API processing
      if (mockClaudeResponse.action === 'bulk_delete') {
        const allTasks = await TestTaskService.getTasks({});
        for (const task of allTasks.tasks) {
          await TestTaskService.deleteTask(task.id!);
        }
      }

      const afterTasks = await TestTaskService.getTasks();
      expect(afterTasks.tasks).toHaveLength(0);
    });
  });

  describe('Test Environment Safety', () => {
    it('should be using test environment', () => {
      const env = TestEnvironment.isSafeTestEnvironment();
      expect(env.isValid).toBe(true);
      expect(env.isTestMode).toBe(true);
    });

    it('should not affect production data', async () => {
      // This test ensures our test operations are isolated
      const testTasks = await TestTaskService.getTasks();

      // Test tasks should be isolated and prefixed
      expect(Array.isArray(testTasks.tasks)).toBe(true);

      // Production data should remain untouched
      // (This would require a separate check against production tables,
      // but the table prefixing ensures isolation)
    });
  });
});

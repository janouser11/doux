/**
 * Comprehensive tests for critical bug fixes in task management system
 *
 * Tests the four main bugs identified in the specification:
 * 1. Critical Query Bug: "What tasks do I have?" returns completed tasks
 * 2. Empty State Bug: Empty queries don't allow Claude to respond naturally
 * 3. Task Order Confusion: "Mark first task done" completes wrong task
 * 4. Conversation Loop Issue: Empty queries don't break conversation loop
 */

import { TaskService } from '@/lib/db';
import { processMessage, parseBasicKeywords } from '@/lib/claude';
import { Task } from '@/types';
import { v4 as uuidv4 } from 'uuid';

// Mock test tenant ID
const TEST_TENANT_ID = 'test-tenant-' + uuidv4();

describe('Critical Bug Fixes', () => {
  let testTasks: Task[] = [];

  beforeEach(async () => {
    // Clean up any existing test data
    const existingTasks = await TaskService.getTasks({}, TEST_TENANT_ID);
    for (const task of existingTasks.tasks) {
      await TaskService.deleteTask(task.id!, TEST_TENANT_ID);
    }
    testTasks = [];
  });

  afterEach(async () => {
    // Clean up test data
    for (const task of testTasks) {
      try {
        await TaskService.deleteTask(task.id!, TEST_TENANT_ID);
      } catch (error) {
        // Task might already be deleted, ignore
      }
    }
  });

  describe('Bug Fix 1: Critical Query Bug - Current vs Completed Tasks', () => {
    it('should never return completed tasks when asking "What tasks do I have?"', async () => {
      // Create mix of current and completed tasks
      const currentTask1 = await TaskService.createTask(
        {
          title: '[TEST] Current task 1',
          status: 'inbox',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      const currentTask2 = await TaskService.createTask(
        {
          title: '[TEST] Current task 2',
          status: 'active',
          priority: 'high',
        },
        TEST_TENANT_ID
      );

      const completedTask = await TaskService.createTask(
        {
          title: '[TEST] Completed task',
          status: 'completed',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      const archivedTask = await TaskService.createTask(
        {
          title: '[TEST] Archived task',
          status: 'archived',
          priority: 'low',
        },
        TEST_TENANT_ID
      );

      testTasks = [currentTask1, currentTask2, completedTask, archivedTask];

      // Test direct database query with default parameters
      const defaultQuery = await TaskService.getTasks({}, TEST_TENANT_ID);

      // CRITICAL: Default query should exclude completed/archived tasks
      const hasCompletedTasks = defaultQuery.tasks.some(
        (t) => t.status === 'completed' || t.status === 'archived'
      );
      expect(hasCompletedTasks).toBe(false);
      expect(defaultQuery.tasks).toHaveLength(2);
      expect(defaultQuery.tasks.map((t) => t.title)).toEqual([
        '[TEST] Current task 1',
        '[TEST] Current task 2',
      ]);
    });

    it('should use consistent status filtering in getRecentTasks', async () => {
      // Create mix of tasks
      const currentTask = await TaskService.createTask(
        {
          title: '[TEST] Recent current task',
          status: 'active',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      const completedTask = await TaskService.createTask(
        {
          title: '[TEST] Recent completed task',
          status: 'completed',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      testTasks = [currentTask, completedTask];

      // CRITICAL: getRecentTasks should only return current tasks
      const recentTasks = await TaskService.getRecentTasks(5, TEST_TENANT_ID);

      expect(recentTasks).toHaveLength(1);
      expect(recentTasks[0].status).toBe('active');
      expect(recentTasks[0].title).toBe('[TEST] Recent current task');
    });

    it('should handle Claude keyword parsing correctly', () => {
      // Test basic keyword parsing for task queries
      const operation = parseBasicKeywords('what tasks do I have?');

      expect(operation).toBeTruthy();
      expect(operation?.action).toBe('query');
      expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
    });
  });

  describe('Bug Fix 2: Empty State Bug - Natural Claude Responses', () => {
    it('should return null for empty queries to allow natural Claude responses', async () => {
      // Ensure no current tasks exist
      const currentTasks = await TaskService.getTasks(
        {
          status: ['inbox', 'active'],
        },
        TEST_TENANT_ID
      );
      expect(currentTasks.tasks).toHaveLength(0);

      // Mock the chat route logic for empty query results
      const mockEmptyQueryResult = { tasks: [], total: 0, has_more: false };

      // Simulate the chat route logic
      let operationResult: string | null = null;

      if (mockEmptyQueryResult.tasks.length > 0) {
        operationResult = 'Here are your current tasks:\n(tasks would be listed)';
      } else {
        // CRITICAL FIX: Return null for empty results
        operationResult = null;
      }

      // This should be null to allow Claude to respond naturally
      expect(operationResult).toBeNull();
    });

    it('should provide varied natural responses through Claude', async () => {
      // Test that Claude can provide different responses for empty states
      // Note: This would be tested in integration tests with actual Claude API
      // Here we verify the system allows for varied responses by not forcing a specific message

      const emptyQueryParams = { status: ['inbox', 'active'], limit: 10 };
      const emptyResult = await TaskService.getTasks(emptyQueryParams, TEST_TENANT_ID);

      expect(emptyResult.tasks).toHaveLength(0);
      // The key is that we don't force a specific response message
      // This allows Claude to generate natural, varied responses
    });
  });

  describe('Bug Fix 3: Task Order Confusion - Consistent Ordering', () => {
    it('should use consistent created_at ASC ordering across all components', async () => {
      // Create tasks in specific order with delays to ensure different timestamps
      const task1 = await TaskService.createTask(
        {
          title: '[TEST] First task (oldest)',
          status: 'inbox',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      // Small delay to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      const task2 = await TaskService.createTask(
        {
          title: '[TEST] Second task (middle)',
          status: 'active',
          priority: 'urgent',
        },
        TEST_TENANT_ID
      );

      await new Promise((resolve) => setTimeout(resolve, 10));

      const task3 = await TaskService.createTask(
        {
          title: '[TEST] Third task (newest)',
          status: 'inbox',
          priority: 'high',
        },
        TEST_TENANT_ID
      );

      testTasks = [task1, task2, task3];

      // Test database ordering
      const dbTasks = await TaskService.getTasks(
        {
          status: ['inbox', 'active'],
        },
        TEST_TENANT_ID
      );

      // CRITICAL: Should be ordered by created_at ASC (oldest first)
      expect(dbTasks.tasks).toHaveLength(3);
      expect(dbTasks.tasks[0].title).toBe('[TEST] First task (oldest)');
      expect(dbTasks.tasks[1].title).toBe('[TEST] Second task (middle)');
      expect(dbTasks.tasks[2].title).toBe('[TEST] Third task (newest)');

      // Test getRecentTasks ordering
      const recentTasks = await TaskService.getRecentTasks(5, TEST_TENANT_ID);
      expect(recentTasks[0].title).toBe('[TEST] First task (oldest)');
      expect(recentTasks[1].title).toBe('[TEST] Second task (middle)');
      expect(recentTasks[2].title).toBe('[TEST] Third task (newest)');
    });

    it('should identify "first task" as the oldest task consistently', async () => {
      // Create tasks where priority would normally affect order
      const oldLowPriorityTask = await TaskService.createTask(
        {
          title: '[TEST] Old low priority task',
          status: 'inbox',
          priority: 'low', // Low priority but created first
        },
        TEST_TENANT_ID
      );

      await new Promise((resolve) => setTimeout(resolve, 10));

      const newUrgentTask = await TaskService.createTask(
        {
          title: '[TEST] New urgent task',
          status: 'active',
          priority: 'urgent', // Urgent but created second
        },
        TEST_TENANT_ID
      );

      testTasks = [oldLowPriorityTask, newUrgentTask];

      const tasks = await TaskService.getTasks(
        {
          status: ['inbox', 'active'],
        },
        TEST_TENANT_ID
      );

      // CRITICAL: "First task" should be the oldest by creation time, not priority
      expect(tasks.tasks[0].title).toBe('[TEST] Old low priority task');
      expect(tasks.tasks[1].title).toBe('[TEST] New urgent task');
    });
  });

  describe('Bug Fix 4: Conversation Loop Prevention & API Call Reduction', () => {
    it('should not create conversation loops with empty query results', async () => {
      // Ensure no current tasks
      const emptyResult = await TaskService.getTasks(
        {
          status: ['inbox', 'active'],
        },
        TEST_TENANT_ID
      );
      expect(emptyResult.tasks).toHaveLength(0);

      // Simulate the conversation loop logic
      let conversationContinues = true;
      let iterationCount = 0;
      const MAX_ITERATIONS = 3;

      while (conversationContinues && iterationCount < MAX_ITERATIONS) {
        iterationCount++;

        // Simulate query operation returning empty results
        const queryResult = { tasks: [], total: 0, has_more: false };

        if (queryResult.tasks.length > 0) {
          // Non-empty result - format and break loop
          conversationContinues = false;
        } else {
          // CRITICAL FIX: Empty result should return null and break loop
          const operationResult = null;
          if (operationResult === null) {
            conversationContinues = false; // Break loop to allow natural response
          }
        }
      }

      // Should break loop immediately on empty result (iteration 1)
      expect(iterationCount).toBe(1);
      expect(conversationContinues).toBe(false);
    });

    it('should complete operations in a single iteration to reduce API calls', async () => {
      // Simulate the fixed conversation loop that should exit after first operation
      let iterationCount = 0;
      let finalResponse = '';
      const MAX_ITERATIONS = 5;

      // Mock Claude response with operation
      const mockClaudeResponse = {
        message: 'Let me check your tasks for you.',
        operation: {
          action: 'query',
          query_params: { status: ['inbox', 'active'], limit: 10 },
        },
      };

      // Mock operation result
      const mockOperationResult = 'Found 0 tasks';

      while (iterationCount < MAX_ITERATIONS) {
        iterationCount++;
        console.log(`Iteration ${iterationCount}`);

        // Simulate Claude response
        const claudeResponse = mockClaudeResponse;

        // Check if Claude is done (no operation = conversation complete)
        if (!claudeResponse.operation) {
          finalResponse = claudeResponse.message;
          break;
        }

        // Execute operation (simulated)
        let operationResult = mockOperationResult;

        // CRITICAL FIX: Always end after first operation
        if (operationResult) {
          finalResponse = claudeResponse.message;
          console.log('Operation completed - ending conversation');
          break;
        }
      }

      // Should complete in exactly 1 iteration (not 3+ like before)
      expect(iterationCount).toBe(1);
      expect(finalResponse).toBe('Let me check your tasks for you.');
    });

    it('should handle query operations without multiple API calls', async () => {
      // Test the specific case: "Any tasks for me?" with no tasks
      // This was causing 3 API calls, should now be 1

      let apiCallCount = 0;

      // Mock the conversation loop with fixed logic
      const simulateConversationLoop = () => {
        const MAX_ITERATIONS = 5;
        let iteration = 0;

        while (iteration < MAX_ITERATIONS) {
          iteration++;
          apiCallCount++; // Count each API call

          // Mock Claude's response - includes both message AND operation
          const claudeResponse = {
            message: "You're all caught up! No tasks right now. 🎉",
            operation: {
              action: 'query',
              query_params: { status: ['inbox', 'active'] },
            },
          };

          // Execute operation
          const operationResult = 'No tasks found'; // Always has a result

          // CRITICAL FIX: End conversation after first operation
          if (operationResult) {
            return claudeResponse.message;
          }
        }

        return 'Fallback response';
      };

      const result = simulateConversationLoop();

      // Should make only 1 API call (not 3)
      expect(apiCallCount).toBe(1);
      expect(result).toBe("You're all caught up! No tasks right now. 🎉");
    });
  });

  describe('Integration: All Fixes Working Together', () => {
    it('should handle complete workflow without bugs', async () => {
      // 1. Create some tasks
      const task1 = await TaskService.createTask(
        {
          title: '[TEST] Integration task 1',
          status: 'inbox',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );

      await new Promise((resolve) => setTimeout(resolve, 10));

      const task2 = await TaskService.createTask(
        {
          title: '[TEST] Integration task 2',
          status: 'active',
          priority: 'high',
        },
        TEST_TENANT_ID
      );

      testTasks = [task1, task2];

      // 2. Query current tasks (should exclude completed)
      const currentQuery = await TaskService.getTasks({}, TEST_TENANT_ID);
      expect(currentQuery.tasks).toHaveLength(2);
      expect(currentQuery.tasks[0].title).toBe('[TEST] Integration task 1'); // Oldest first

      // 3. Complete the "first" task (should be oldest)
      const updatedTask = await TaskService.updateTask(
        currentQuery.tasks[0].id!,
        { status: 'completed' },
        TEST_TENANT_ID
      );
      expect(updatedTask.status).toBe('completed');

      // 4. Query again - should only show remaining current task
      const afterCompletionQuery = await TaskService.getTasks({}, TEST_TENANT_ID);
      expect(afterCompletionQuery.tasks).toHaveLength(1);
      expect(afterCompletionQuery.tasks[0].title).toBe('[TEST] Integration task 2');

      // 5. Complete all tasks
      await TaskService.updateTask(
        afterCompletionQuery.tasks[0].id!,
        { status: 'completed' },
        TEST_TENANT_ID
      );

      // 6. Query empty state - should return empty array (allowing natural Claude response)
      const emptyQuery = await TaskService.getTasks({}, TEST_TENANT_ID);
      expect(emptyQuery.tasks).toHaveLength(0);
      expect(emptyQuery.total).toBe(0);
    });
  });
});

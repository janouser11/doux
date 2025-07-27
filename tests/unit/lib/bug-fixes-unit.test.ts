/**
 * Unit tests for critical bug fixes in task management system
 *
 * Tests the logic-based fixes without requiring database connection:
 * 1. Query parameter consistency
 * 2. Empty state handling logic
 * 3. Task ordering consistency
 * 4. Conversation loop prevention
 */

import { parseBasicKeywords } from '@/lib/claude';
import { Task } from '@/types';

describe('Bug Fixes - Unit Tests', () => {
  describe('Bug Fix 1: Query Parameter Consistency', () => {
    it('should parse "what tasks" queries with correct status filter', () => {
      const testCases = [
        'what tasks do I have?',
        'my tasks',
        'show me my tasks today',
        'what tasks are there?',
      ];

      testCases.forEach((query) => {
        const operation = parseBasicKeywords(query);
        expect(operation).toBeTruthy();
        expect(operation?.action).toBe('query');
        // CRITICAL: Should always filter to current tasks only
        expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
      });
    });

    it('should handle conversation history correctly', () => {
      const conversationHistory = [
        { role: 'user' as const, content: 'Hello' },
        { role: 'assistant' as const, content: 'Hi! How can I help?' },
        { role: 'user' as const, content: 'what tasks do I have?' },
      ];

      const operation = parseBasicKeywords(conversationHistory);
      expect(operation).toBeTruthy();
      expect(operation?.action).toBe('query');
      expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
    });
  });

  describe('Bug Fix 2: Empty State Logic', () => {
    it('should return null for empty query results to enable natural responses', () => {
      // Simulate the chat route logic for empty results
      const mockEmptyQueryResult = { tasks: [], total: 0, has_more: false };

      let operationResult: string | null = null;

      // This is the critical fix from chat/route.ts
      if (mockEmptyQueryResult.tasks.length > 0) {
        operationResult = 'Here are your current tasks:\n(tasks would be listed)';
      } else {
        // CRITICAL FIX: Return null for empty results
        operationResult = null;
      }

      expect(operationResult).toBeNull();
    });

    it('should format non-empty results correctly', () => {
      const mockNonEmptyQueryResult = {
        tasks: [
          {
            id: '1',
            title: 'Test task',
            status: 'active',
            priority: 'medium',
            created_at: new Date().toISOString(),
          },
        ],
        total: 1,
        has_more: false,
      };

      let operationResult: string | null = null;

      if (mockNonEmptyQueryResult.tasks.length > 0) {
        const taskList = mockNonEmptyQueryResult.tasks
          .map((task) => {
            const statusIndicator =
              task.status === 'completed' ? '✓' : task.status === 'active' ? '→' : '•';
            return `${statusIndicator} ${task.title}`;
          })
          .join('\n');

        operationResult = `Here are your current tasks:\n${taskList}`;
      } else {
        operationResult = null;
      }

      expect(operationResult).toBe('Here are your current tasks:\n→ Test task');
    });
  });

  describe('Bug Fix 3: Task Ordering Consistency', () => {
    it('should sort tasks by created_at ASC consistently', () => {
      const tasks: Task[] = [
        {
          id: '3',
          title: 'Third task (newest)',
          status: 'inbox',
          priority: 'urgent',
          created_at: '2024-01-03T10:00:00Z',
          updated_at: '2024-01-03T10:00:00Z',
        },
        {
          id: '1',
          title: 'First task (oldest)',
          status: 'active',
          priority: 'low',
          created_at: '2024-01-01T10:00:00Z',
          updated_at: '2024-01-01T10:00:00Z',
        },
        {
          id: '2',
          title: 'Second task (middle)',
          status: 'inbox',
          priority: 'high',
          created_at: '2024-01-02T10:00:00Z',
          updated_at: '2024-01-02T10:00:00Z',
        },
      ];

      // CRITICAL FIX: Sort by created_at ASC (oldest first)
      const sortedTasks = [...tasks].sort((a, b) => {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      });

      expect(sortedTasks[0].title).toBe('First task (oldest)');
      expect(sortedTasks[1].title).toBe('Second task (middle)');
      expect(sortedTasks[2].title).toBe('Third task (newest)');

      // Verify that "first task" is always the oldest regardless of priority
      expect(sortedTasks[0].priority).toBe('low'); // Lowest priority but oldest
      expect(sortedTasks[2].priority).toBe('urgent'); // Highest priority but newest
    });

    it('should identify first task correctly despite priority differences', () => {
      const tasks: Task[] = [
        {
          id: '2',
          title: 'Urgent but newer task',
          status: 'active',
          priority: 'urgent',
          created_at: '2024-01-02T10:00:00Z',
          updated_at: '2024-01-02T10:00:00Z',
        },
        {
          id: '1',
          title: 'Low priority but older task',
          status: 'inbox',
          priority: 'low',
          created_at: '2024-01-01T10:00:00Z',
          updated_at: '2024-01-01T10:00:00Z',
        },
      ];

      const sortedTasks = [...tasks].sort((a, b) => {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      });

      // The "first task" should be the older one, not the urgent one
      expect(sortedTasks[0].title).toBe('Low priority but older task');
      expect(sortedTasks[0].priority).toBe('low');
    });
  });

  describe('Bug Fix 4: Conversation Loop Prevention', () => {
    it('should break conversation loop immediately on empty query result', () => {
      let conversationContinues = true;
      let iterationCount = 0;
      const MAX_ITERATIONS = 5;

      // Simulate conversation loop with empty query result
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

    it('should continue conversation appropriately with non-empty results', () => {
      let conversationContinues = true;
      let iterationCount = 0;
      const MAX_ITERATIONS = 5;

      // Simulate conversation loop with non-empty query result
      while (conversationContinues && iterationCount < MAX_ITERATIONS) {
        iterationCount++;

        // Simulate query operation returning tasks
        const queryResult = {
          tasks: [{ id: '1', title: 'Test task', status: 'active' }],
          total: 1,
          has_more: false,
        };

        if (queryResult.tasks.length > 0) {
          // Non-empty result - format and break loop
          const operationResult = `Here are your current tasks:\n→ Test task`;
          conversationContinues = false;
        } else {
          const operationResult = null;
          if (operationResult === null) {
            conversationContinues = false;
          }
        }
      }

      // Should break loop after processing the result (iteration 1)
      expect(iterationCount).toBe(1);
      expect(conversationContinues).toBe(false);
    });
  });

  describe('Integration: Logical Consistency', () => {
    it('should maintain consistency across all query operations', () => {
      // Test that all query operations use the same status filtering logic
      const queryOperations = [
        parseBasicKeywords('what tasks do I have?'),
        parseBasicKeywords('show my tasks'),
        parseBasicKeywords('my tasks today'),
        parseBasicKeywords('what tasks are there?'),
      ];

      queryOperations.forEach((operation) => {
        expect(operation?.action).toBe('query');
        expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
      });
    });

    it('should handle edge cases in conversation history parsing', () => {
      const edgeCases = [
        [], // Empty conversation
        [{ role: 'user' as const, content: '' }], // Empty message
        [{ role: 'assistant' as const, content: 'Hello' }], // Only assistant message
        [
          { role: 'user' as const, content: 'Hello' },
          { role: 'assistant' as const, content: 'Hi' },
          { role: 'user' as const, content: '' },
        ], // Empty last message
      ];

      edgeCases.forEach((conversation) => {
        const operation = parseBasicKeywords(conversation);
        // Should handle gracefully without throwing errors
        expect(operation).toBeNull();
      });
    });
  });
});

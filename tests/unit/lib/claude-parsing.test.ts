/**
 * Unit tests for Claude parsing logic bug fixes
 *
 * Tests specifically the parseBasicKeywords function to verify:
 * 1. Correct status filtering for "what tasks" queries
 * 2. Conversation history handling
 * 3. Edge case handling
 */

// Import just the function we need to avoid dependency issues
import { parseBasicKeywords } from '@/lib/claude';

describe('Claude Parsing - Bug Fixes', () => {
  describe('Bug Fix 1: Query Status Filtering', () => {
    it('should filter to current tasks only for "what tasks" queries', () => {
      const testCases = [
        'what tasks do I have?',
        'my tasks',
        'show me my tasks today',
        'what tasks are there?',
        'what tasks?',
        'my tasks today',
      ];

      testCases.forEach((query) => {
        const operation = parseBasicKeywords(query);
        expect(operation).toBeTruthy();
        expect(operation?.action).toBe('query');
        // CRITICAL: Should always filter to current tasks only (inbox + active)
        expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
        // Should include reasonable limit
        expect(operation?.query_params?.limit).toBe(10);
      });
    });

    it('should handle conversation history correctly', () => {
      const conversationHistory = [
        { role: 'user' as const, content: 'Hello there' },
        { role: 'assistant' as const, content: 'Hi! How can I help you today?' },
        { role: 'user' as const, content: 'what tasks do I have?' },
      ];

      const operation = parseBasicKeywords(conversationHistory);
      expect(operation).toBeTruthy();
      expect(operation?.action).toBe('query');
      expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
    });

    it('should handle single user message in conversation', () => {
      const conversationHistory = [{ role: 'user' as const, content: 'what tasks do I have?' }];

      const operation = parseBasicKeywords(conversationHistory);
      expect(operation).toBeTruthy();
      expect(operation?.action).toBe('query');
      expect(operation?.query_params?.status).toEqual(['inbox', 'active']);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty conversation gracefully', () => {
      const operation = parseBasicKeywords([]);
      expect(operation).toBeNull();
    });

    it('should handle conversation with no user messages', () => {
      const conversationHistory = [
        { role: 'assistant' as const, content: 'Hello!' },
        { role: 'assistant' as const, content: 'How can I help?' },
      ];

      const operation = parseBasicKeywords(conversationHistory);
      expect(operation).toBeNull();
    });

    it('should handle empty user message', () => {
      const operation = parseBasicKeywords('');
      expect(operation).toBeNull();
    });

    it('should handle conversation with empty last user message', () => {
      const conversationHistory = [
        { role: 'user' as const, content: 'Hello' },
        { role: 'assistant' as const, content: 'Hi!' },
        { role: 'user' as const, content: '' },
      ];

      const operation = parseBasicKeywords(conversationHistory);
      expect(operation).toBeNull();
    });
  });

  describe('Other Keyword Parsing', () => {
    it('should handle task creation keywords', () => {
      const createQueries = [
        'create a task to review documents',
        'add buy groceries to my list',
        'create finish the report',
      ];

      createQueries.forEach((query) => {
        const operation = parseBasicKeywords(query);
        expect(operation).toBeTruthy();
        expect(operation?.action).toBe('create');
        expect(operation?.tasks).toBeDefined();
        expect(operation?.tasks?.[0]?.priority).toBe('medium');
        expect(operation?.tasks?.[0]?.status).toBe('inbox');
      });
    });

    it('should handle completion keywords', () => {
      const completeQueries = ['mark task done', 'complete the first item', 'task completed'];

      completeQueries.forEach((query) => {
        const operation = parseBasicKeywords(query);
        expect(operation).toBeTruthy();
        expect(operation?.action).toBe('query');
        expect(operation?.query_params?.status).toBe('active');
        expect(operation?.query_params?.limit).toBe(1);
      });
    });
  });

  describe('Bug Fix: Consistent Behavior', () => {
    it('should always return consistent query parameters for task listing', () => {
      const variations = [
        'what tasks do I have?',
        'show my tasks',
        'what tasks?',
        'my tasks today',
        'what tasks are there',
        'show me what I need to do',
      ];

      const results = variations.map((query) => parseBasicKeywords(query));

      // All should return query operations
      results.forEach((result) => {
        expect(result?.action).toBe('query');
      });

      // All should use the same status filter
      const statusFilters = results.map((r) => r?.query_params?.status);
      statusFilters.forEach((filter) => {
        expect(filter).toEqual(['inbox', 'active']);
      });
    });
  });
});

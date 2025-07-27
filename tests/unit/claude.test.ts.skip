import { jest } from '@jest/globals';

// Mock the Anthropic SDK before importing
const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: mockCreate,
      },
    })),
  };
});

// Import after mocking
import { processMessage, parseBasicKeywords } from '@/lib/claude';
import { Task } from '@/types';

describe('Claude Integration', () => {
  describe('parseBasicKeywords', () => {
    test('should parse create task commands', () => {
      const result = parseBasicKeywords('create a task to buy groceries');

      expect(result).toEqual({
        action: 'create',
        tasks: [
          {
            title: 'a task to buy groceries',
            priority: 'medium',
            status: 'inbox',
          },
        ],
      });
    });

    test('should parse add task commands', () => {
      const result = parseBasicKeywords('add meeting with client');

      expect(result).toEqual({
        action: 'create',
        tasks: [
          {
            title: 'meeting with client',
            priority: 'medium',
            status: 'inbox',
          },
        ],
      });
    });

    test('should parse done/complete queries', () => {
      const result = parseBasicKeywords('mark something as done');

      expect(result).toEqual({
        action: 'query',
        query_params: { status: 'active', limit: 1 },
      });
    });

    test('should parse today queries', () => {
      const result = parseBasicKeywords('show me today tasks');

      expect(result).toEqual({
        action: 'query',
        query_params: { view: 'today' },
      });
    });

    test('should return null for unrecognized commands', () => {
      const result = parseBasicKeywords('hello world');
      expect(result).toBeNull();
    });
  });

  describe('processMessage', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    test('should process simple task creation', async () => {
      // Mock Claude API response with tool use
      mockCreate.mockResolvedValue({
        content: [
          {
            type: 'tool_use',
            name: 'task_operations',
            input: {
              action: 'create',
              tasks: [
                {
                  title: 'Buy groceries',
                  priority: 'medium',
                  status: 'inbox',
                  due_date: '2025-06-14',
                },
              ],
            },
          },
          {
            type: 'text',
            text: "I'll create a task for buying groceries tomorrow.",
          },
        ],
      } as any);

      const recentTasks: Task[] = [];
      const result = await processMessage(
        'create a task to buy groceries tomorrow',
        recentTasks,
        'UTC'
      );

      expect(result).toEqual({
        message: "I'll create a task for buying groceries tomorrow.",
        operation: {
          action: 'create',
          tasks: [
            {
              title: 'Buy groceries',
              priority: 'medium',
              status: 'inbox',
              due_date: '2025-06-14',
            },
          ],
        },
      });

      // Verify Claude API was called with correct parameters
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          system: expect.stringContaining('task management assistant'),
          messages: [{ role: 'user', content: 'create a task to buy groceries tomorrow' }],
          tools: expect.arrayContaining([
            expect.objectContaining({
              name: 'task_operations',
              description: 'Parse natural language into task management operations',
            }),
          ]),
        })
      );
    });

    test.skip('should handle Claude API errors gracefully', async () => {
      mockCreate.mockRejectedValue(new Error('API Error'));

      const result = await processMessage('create task', [], 'UTC');

      expect(result).toEqual({
        message: 'Sorry, I encountered an error processing your request. Please try again.',
      });
    });

    test('should handle responses without tool use', async () => {
      mockCreate.mockResolvedValue({
        content: [
          {
            type: 'text',
            text: 'I understand you want to create a task.',
          },
        ],
      });

      const result = await processMessage('create task', [], 'UTC');

      expect(result).toEqual({
        message: 'I understand you want to create a task.',
        operation: undefined,
      });
    });

    test('should include recent tasks in context', async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'Response' }],
      });

      const recentTasks: Task[] = [
        {
          id: '1',
          title: 'Previous task',
          priority: 'medium',
          status: 'active',
          created_at: '2025-06-13T10:00:00Z',
          updated_at: '2025-06-13T10:00:00Z',
          metadata: {},
        },
      ];

      await processMessage('show tasks', recentTasks, 'America/New_York');

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining('America/New_York'),
          system: expect.stringContaining(JSON.stringify(recentTasks)),
        })
      );
    });
  });
});

/**
 * MSW (Mock Service Worker) handlers for API testing
 * Provides reliable, predictable API responses for tests
 */

import { http, HttpResponse } from 'msw';
import { testFixtures } from '../utils/test-data';
import { recordTestAPICall } from '../utils/api-safety';

// Mock task data
let mockTasks: any[] = [];
let mockConversations: any[] = [];

// Reset mocks between tests
export function resetMockData(): void {
  mockTasks = [];
  mockConversations = [];
}

export const handlers = [
  // Claude API mock
  http.post('https://api.anthropic.com/v1/messages', async ({ request }) => {
    recordTestAPICall('Claude API');

    const body = (await request.json()) as any;
    const userMessage = body.messages?.[0]?.content || '';

    // Simulate task operations based on message content
    if (userMessage.includes('create') || userMessage.includes('add')) {
      return HttpResponse.json({
        content: [
          {
            type: 'tool_use',
            name: 'task_operations',
            input: {
              action: 'create',
              tasks: [
                {
                  title: 'Mock Task',
                  priority: 'medium',
                  status: 'inbox',
                  due_date: '2025-06-14',
                },
              ],
            },
          },
          {
            type: 'text',
            text: "I'll create that task for you.",
          },
        ],
      });
    }

    if (userMessage.includes('show') || userMessage.includes('list')) {
      return HttpResponse.json({
        content: [
          {
            type: 'tool_use',
            name: 'task_operations',
            input: {
              action: 'query',
              query_params: {},
            },
          },
          {
            type: 'text',
            text: 'Here are your tasks.',
          },
        ],
      });
    }

    // Default response
    return HttpResponse.json({
      content: [
        {
          type: 'text',
          text: 'I understand. How can I help you with your tasks?',
        },
      ],
    });
  }),

  // Tasks API endpoints
  http.get('http://localhost:3001/api/tasks', () => {
    return HttpResponse.json({
      tasks: mockTasks,
      total: mockTasks.length,
      has_more: false,
    });
  }),

  http.post('http://localhost:3001/api/tasks', async ({ request }) => {
    const taskData = (await request.json()) as any;
    const newTask = {
      id: `mock-${Date.now()}`,
      ...taskData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockTasks.push(newTask);
    return HttpResponse.json(newTask, { status: 201 });
  }),

  http.get('http://localhost:3001/api/task/:id', ({ params }) => {
    const task = mockTasks.find((t) => t.id === params.id);
    if (!task) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    return HttpResponse.json(task);
  }),

  http.put('http://localhost:3001/api/task/:id', async ({ params, request }) => {
    const updates = (await request.json()) as any;
    const taskIndex = mockTasks.findIndex((t) => t.id === params.id);

    if (taskIndex === -1) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    mockTasks[taskIndex] = {
      ...mockTasks[taskIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };

    return HttpResponse.json(mockTasks[taskIndex]);
  }),

  http.delete('http://localhost:3001/api/task/:id', ({ params }) => {
    const taskIndex = mockTasks.findIndex((t) => t.id === params.id);
    if (taskIndex === -1) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    mockTasks.splice(taskIndex, 1);
    return HttpResponse.json({ success: true });
  }),

  // Chat API endpoint
  http.post('http://localhost:3001/api/chat', async ({ request }) => {
    const { message } = (await request.json()) as any;

    // Simulate different responses based on message content
    if (message.includes('create') || message.includes('add')) {
      const newTask = {
        id: `mock-${Date.now()}`,
        ...testFixtures.inboxTask(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      mockTasks.push(newTask);

      return HttpResponse.json({
        response: "I've created that task for you.",
        operation: {
          type: 'create',
          affected_tasks: [newTask],
          count: 1,
        },
        conversation_id: `conv-${Date.now()}`,
      });
    }

    if (message.includes('show') || message.includes('list')) {
      return HttpResponse.json({
        response: 'Here are your tasks.',
        operation: {
          type: 'query',
          affected_tasks: mockTasks,
          count: mockTasks.length,
        },
        conversation_id: `conv-${Date.now()}`,
      });
    }

    return HttpResponse.json({
      response: 'I understand. How can I help you manage your tasks?',
      operation: {
        type: 'none',
        affected_tasks: [],
        count: 0,
      },
      conversation_id: `conv-${Date.now()}`,
    });
  }),

  // Auth endpoints
  http.post('http://localhost:3001/api/auth', async ({ request }) => {
    const { password } = (await request.json()) as any;

    if (password === 'testpassword123') {
      return HttpResponse.json({
        message: 'Authentication successful',
        session_id: 'test-session-id',
      });
    }

    return HttpResponse.json(
      { error: 'unauthorized', message: 'Invalid password' },
      { status: 401 }
    );
  }),

  http.delete('http://localhost:3001/api/auth', () => {
    return HttpResponse.json({ message: 'Logged out successfully' });
  }),

  // Summary endpoint
  http.get('http://localhost:3001/api/summary', () => {
    const active = mockTasks.filter((t) => t.status === 'active').length;
    const completed = mockTasks.filter((t) => t.status === 'completed').length;
    const overdue = mockTasks.filter(
      (t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
    ).length;

    return HttpResponse.json({
      total_tasks: mockTasks.length,
      active_tasks: active,
      completed_tasks: completed,
      overdue_tasks: overdue,
      completion_rate: mockTasks.length > 0 ? (completed / mockTasks.length) * 100 : 0,
    });
  }),

  // Feedback endpoints
  http.post('http://localhost:3001/api/feedback', async ({ request }) => {
    const feedback = (await request.json()) as any;

    // Validate required fields
    if (!feedback.message || feedback.message.trim() === '') {
      return HttpResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Validate type
    const validTypes = ['bug', 'feature', 'general', 'improvement'];
    if (feedback.type && !validTypes.includes(feedback.type)) {
      return HttpResponse.json({ error: 'Invalid feedback type' }, { status: 400 });
    }

    // Success response
    return HttpResponse.json({
      success: true,
      feedback: {
        id: `feedback-${Date.now()}`,
        type: feedback.type || 'general',
        message: feedback.message,
        metadata: feedback.metadata || {},
        created_at: new Date().toISOString(),
      },
    });
  }),

  http.get('http://localhost:3001/api/feedback', ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');

    // Mock feedback data
    const mockFeedback = [
      {
        id: 'feedback-1',
        type: 'general',
        message: 'Great app!',
        metadata: {},
        created_at: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'feedback-2',
        type: 'bug',
        message: 'Found a bug in task creation',
        metadata: { severity: 'medium' },
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'feedback-3',
        type: 'feature',
        message: 'Would love dark mode',
        metadata: {},
        created_at: new Date().toISOString(),
      },
    ];

    // Filter by type if provided
    const filtered = type ? mockFeedback.filter((f) => f.type === type) : mockFeedback;

    return HttpResponse.json({
      success: true,
      feedback: filtered,
    });
  }),
];

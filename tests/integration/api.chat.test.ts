import { jest } from '@jest/globals';
import { POST } from '@/app/api/chat/route';
import { NextRequest } from 'next/server';
import { createMockSession, mockGetServerSession } from '../helpers/mock-auth';

// Mock NextAuth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

// Mock the dependencies
jest.mock('@/lib/claude', () => ({
  processMessage: jest.fn(),
  parseBasicKeywords: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  TaskService: {
    getRecentTasks: jest.fn(),
    createTask: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn(),
    getTasks: jest.fn(),
  },
  ConversationService: {
    createConversation: jest.fn(),
    conversationExists: jest.fn(),
    getConversation: jest.fn(),
    saveMessage: jest.fn(),
  },
}));

const mockProcessMessage = require('@/lib/claude').processMessage;
const mockParseBasicKeywords = require('@/lib/claude').parseBasicKeywords;
const mockTaskService = require('@/lib/db').TaskService;
const mockConversationService = require('@/lib/db').ConversationService;
const { getServerSession } = require('next-auth');

describe('/api/chat', () => {
  let mockSession: any;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock session
    mockSession = createMockSession();
    getServerSession.mockResolvedValue(mockSession);
    
    // Setup default mocks
    mockTaskService.getRecentTasks.mockResolvedValue([]);
    mockConversationService.createConversation.mockResolvedValue('conv-123');
    mockConversationService.conversationExists.mockResolvedValue(false);
    mockConversationService.getConversation.mockResolvedValue([]);
    mockConversationService.saveMessage.mockResolvedValue(undefined);
  });

  const createRequest = (body: any) => {
    return new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  };

  test('should create a task successfully', async () => {
    // Mock Claude response
    mockProcessMessage.mockResolvedValue({
      message: 'Task created successfully',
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

    // Mock database response
    mockTaskService.createTask.mockResolvedValue({
      id: '123',
      title: 'Buy groceries',
      priority: 'medium',
      status: 'inbox',
      due_date: '2025-06-14',
      created_at: '2025-06-13T10:00:00Z',
      updated_at: '2025-06-13T10:00:00Z',
      metadata: {},
    });

    const request = createRequest({
      message: 'create a task to buy groceries tomorrow',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      response: 'Task created successfully',
      operation: {
        type: 'create',
        affected_tasks: [
          {
            id: '123',
            title: 'Buy groceries',
            priority: 'medium',
            status: 'inbox',
            due_date: '2025-06-14',
            created_at: '2025-06-13T10:00:00Z',
            updated_at: '2025-06-13T10:00:00Z',
            metadata: {},
          },
        ],
        count: 1,
      },
      conversation_id: 'conv-123',
    });

    expect(mockTaskService.createTask).toHaveBeenCalledWith({
      title: 'Buy groceries',
      priority: 'medium',
      status: 'inbox',
      due_date: '2025-06-14',
      metadata: {},
    });
  });

  test('should handle query operations', async () => {
    mockProcessMessage.mockResolvedValue({
      message: 'Here are your tasks',
      operation: {
        action: 'query',
        query_params: { status: 'active' },
      },
    });

    mockTaskService.getTasks.mockResolvedValue({
      tasks: [
        {
          id: '1',
          title: 'Existing task',
          priority: 'high',
          status: 'active',
          created_at: '2025-06-13T09:00:00Z',
          updated_at: '2025-06-13T09:00:00Z',
          metadata: {},
        },
      ],
      total: 1,
    });

    const request = createRequest({
      message: 'show me active tasks',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.operation.type).toBe('query');
    expect(data.operation.affected_tasks).toHaveLength(1);
    expect(data.operation.affected_tasks[0].title).toBe('Existing task');
  });

  test('should fall back to keyword parsing when Claude fails', async () => {
    // Claude fails
    mockProcessMessage.mockRejectedValue(new Error('Claude API error'));

    // Fallback succeeds
    mockParseBasicKeywords.mockReturnValue({
      action: 'create',
      tasks: [
        {
          title: 'test task',
          priority: 'medium',
          status: 'inbox',
        },
      ],
    });

    mockTaskService.createTask.mockResolvedValue({
      id: '456',
      title: 'test task',
      priority: 'medium',
      status: 'inbox',
      created_at: '2025-06-13T10:00:00Z',
      updated_at: '2025-06-13T10:00:00Z',
      metadata: {},
    });

    const request = createRequest({
      message: 'create test task',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.response).toBe('I understood your request and will process it.');
    expect(data.operation.type).toBe('create');
    expect(mockParseBasicKeywords).toHaveBeenCalledWith('create test task');
  });

  test('should handle invalid requests', async () => {
    const request = createRequest({
      message: '', // Empty message
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
  });

  test('should handle database errors', async () => {
    mockProcessMessage.mockResolvedValue({
      message: 'Creating task',
      operation: {
        action: 'create',
        tasks: [{ title: 'Test', priority: 'medium', status: 'inbox' }],
      },
    });

    // Database operation fails
    mockTaskService.createTask.mockRejectedValue(new Error('DB Error'));

    const request = createRequest({
      message: 'create task',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('internal_error');
  });

  test('should handle update operations', async () => {
    mockProcessMessage.mockResolvedValue({
      message: 'Task updated',
      operation: {
        action: 'update',
        tasks: [
          {
            id: '123',
            title: 'Updated task',
            status: 'completed',
          },
        ],
      },
    });

    mockTaskService.updateTask.mockResolvedValue({
      id: '123',
      title: 'Updated task',
      priority: 'medium',
      status: 'completed',
      created_at: '2025-06-13T09:00:00Z',
      updated_at: '2025-06-13T10:00:00Z',
      completed_at: '2025-06-13T10:00:00Z',
      metadata: {},
    });

    const request = createRequest({
      message: 'mark task 123 as done',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.operation.type).toBe('update');
    expect(data.operation.affected_tasks[0].status).toBe('completed');
    expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
      id: '123',
      title: 'Updated task',
      status: 'completed',
    });
  });

  test('should handle delete operations', async () => {
    mockProcessMessage.mockResolvedValue({
      message: 'Task deleted',
      operation: {
        action: 'delete',
        tasks: [{ id: '123', title: 'To delete' }],
      },
    });

    mockTaskService.deleteTask.mockResolvedValue(undefined);

    const request = createRequest({
      message: 'delete task 123',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.operation.type).toBe('delete');
    expect(mockTaskService.deleteTask).toHaveBeenCalledWith('123');
  });
});

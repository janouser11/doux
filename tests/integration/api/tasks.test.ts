import { GET, POST } from '@/app/api/tasks/route';
import { NextRequest } from 'next/server';
import { TaskService } from '@/lib/db';
import { Task } from '@/types';
import { TEST_TENANT_ID } from '@/tests/fixtures/constants/test-constants';

// Mock NextAuth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn().mockResolvedValue({
    user: {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      tenant_id: TEST_TENANT_ID,
    },
  }),
}));

jest.mock('@/lib/auth-nextauth', () => ({
  authOptions: {},
  requireAuthentication: jest.fn((session) => session),
}));

// Mock the db module
jest.mock('@/lib/db', () => ({
  TaskService: {
    getTasks: jest.fn(),
    createTask: jest.fn(),
  },
}));

describe('/api/tasks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/tasks', () => {
    const mockTasks: Task[] = [
      {
        id: '1',
        title: 'Test Task 1',
        status: 'pending',
        priority: 'high',
        created_at: '2025-06-14T10:00:00Z',
        updated_at: '2025-06-14T10:00:00Z',
      },
      {
        id: '2',
        title: 'Test Task 2',
        status: 'completed',
        priority: 'medium',
        created_at: '2025-06-14T11:00:00Z',
        updated_at: '2025-06-14T11:00:00Z',
        completed_at: '2025-06-14T12:00:00Z',
      },
    ];

    it('should return tasks with pagination', async () => {
      (TaskService.getTasks as jest.Mock).mockResolvedValue({
        tasks: mockTasks,
        total: 2,
        hasMore: false,
      });

      const request = new NextRequest('http://localhost:3000/api/tasks');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toEqual({
        success: true,
        tasks: mockTasks,
        total: 2,
        hasMore: false,
      });
      expect(TaskService.getTasks).toHaveBeenCalledWith(
        {
          limit: 50,
          offset: 0,
        },
        TEST_TENANT_ID
      );
    });

    it('should filter tasks by status', async () => {
      (TaskService.getTasks as jest.Mock).mockResolvedValue({
        tasks: [mockTasks[0]],
        total: 1,
        hasMore: false,
      });

      const request = new NextRequest('http://localhost:3000/api/tasks?status=pending');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.tasks).toHaveLength(1);
      expect(TaskService.getTasks).toHaveBeenCalledWith(
        {
          limit: 50,
          offset: 0,
          status: 'pending',
        },
        TEST_TENANT_ID
      );
    });

    it('should filter tasks by priority', async () => {
      (TaskService.getTasks as jest.Mock).mockResolvedValue({
        tasks: [mockTasks[0]],
        total: 1,
        hasMore: false,
      });

      const request = new NextRequest('http://localhost:3000/api/tasks?priority=high');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(TaskService.getTasks).toHaveBeenCalledWith(
        {
          limit: 50,
          offset: 0,
          priority: 'high',
        },
        TEST_TENANT_ID
      );
    });

    it('should handle pagination parameters', async () => {
      (TaskService.getTasks as jest.Mock).mockResolvedValue({
        tasks: mockTasks,
        total: 100,
        hasMore: true,
      });

      const request = new NextRequest('http://localhost:3000/api/tasks?limit=20&offset=40');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.hasMore).toBe(true);
      expect(TaskService.getTasks).toHaveBeenCalledWith(
        {
          limit: 20,
          offset: 40,
        },
        TEST_TENANT_ID
      );
    });

    it('should return 400 when limit exceeds 200', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks?limit=201');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('Limit cannot exceed 200');
      expect(TaskService.getTasks).not.toHaveBeenCalled();
    });

    it('should search tasks by query', async () => {
      (TaskService.getTasks as jest.Mock).mockResolvedValue({
        tasks: mockTasks,
        total: 2,
        hasMore: false,
      });

      const request = new NextRequest('http://localhost:3000/api/tasks?q=test');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(TaskService.getTasks).toHaveBeenCalledWith(
        {
          limit: 50,
          offset: 0,
          search: 'test',
        },
        TEST_TENANT_ID
      );
    });

    it('should return 401 when not authenticated', async () => {
      const { getServerSession } = jest.requireMock('next-auth');
      getServerSession.mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost:3000/api/tasks');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('unauthorized');
      expect(TaskService.getTasks).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/tasks', () => {
    it('should create a new task', async () => {
      const newTask: Task = {
        id: '3',
        title: 'New Task',
        status: 'pending',
        priority: 'medium',
        created_at: '2025-06-14T13:00:00Z',
        updated_at: '2025-06-14T13:00:00Z',
      };

      (TaskService.createTask as jest.Mock).mockResolvedValue(newTask);

      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'New Task',
          priority: 'medium',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data).toEqual(newTask);
      expect(TaskService.createTask).toHaveBeenCalledWith(
        {
          title: 'New Task',
          priority: 'medium',
          status: 'pending',
        },
        TEST_TENANT_ID
      );
    });

    it('should return 400 when title is missing', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          priority: 'medium',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('Title is required');
      expect(TaskService.createTask).not.toHaveBeenCalled();
    });

    it('should validate priority values', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Test Task',
          priority: 'invalid',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toContain('Invalid priority');
      expect(TaskService.createTask).not.toHaveBeenCalled();
    });

    it('should set default values for optional fields', async () => {
      const newTask: Task = {
        id: '4',
        title: 'Simple Task',
        status: 'pending',
        priority: 'medium',
        created_at: '2025-06-14T14:00:00Z',
        updated_at: '2025-06-14T14:00:00Z',
      };

      (TaskService.createTask as jest.Mock).mockResolvedValue(newTask);

      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Simple Task',
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
      expect(TaskService.createTask).toHaveBeenCalledWith(
        {
          title: 'Simple Task',
          status: 'pending',
          priority: 'medium',
        },
        TEST_TENANT_ID
      );
    });

    it('should return 401 when not authenticated', async () => {
      const { getServerSession } = jest.requireMock('next-auth');
      getServerSession.mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Test Task',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('unauthorized');
      expect(TaskService.createTask).not.toHaveBeenCalled();
    });

    it('should handle database errors gracefully', async () => {
      (TaskService.createTask as jest.Mock).mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Test Task',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('internal_error');
      expect(data.message).toBe('Failed to create task');
    });
  });
});

import { PATCH } from '@/app/api/task/[id]/quick-update/route';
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
    quickUpdateTask: jest.fn(),
  },
}));

describe('/api/task/[id]/quick-update', () => {
  const mockTask: Task = {
    id: '123',
    title: 'Test Task',
    status: 'pending',
    priority: 'high',
    created_at: '2025-06-14T10:00:00Z',
    updated_at: '2025-06-14T10:00:00Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should quickly update task status', async () => {
    const updatedTask = { ...mockTask, status: 'completed' as const };
    (TaskService.quickUpdateTask as jest.Mock).mockResolvedValue(updatedTask);

    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'completed',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      success: true,
      task: updatedTask,
    });
    expect(TaskService.quickUpdateTask).toHaveBeenCalledWith('123', {
      status: 'completed',
    }, TEST_TENANT_ID);
  });

  it('should quickly update task priority', async () => {
    const updatedTask = { ...mockTask, priority: 'low' as const };
    (TaskService.quickUpdateTask as jest.Mock).mockResolvedValue(updatedTask);

    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        priority: 'low',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.task.priority).toBe('low');
    expect(TaskService.quickUpdateTask).toHaveBeenCalledWith('123', {
      priority: 'low',
    }, TEST_TENANT_ID);
  });

  it('should update both status and priority', async () => {
    const updatedTask = {
      ...mockTask,
      status: 'in_progress' as const,
      priority: 'medium' as const,
    };
    (TaskService.quickUpdateTask as jest.Mock).mockResolvedValue(updatedTask);

    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'in_progress',
        priority: 'medium',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.task.status).toBe('in_progress');
    expect(data.task.priority).toBe('medium');
    expect(TaskService.quickUpdateTask).toHaveBeenCalledWith('123', {
      status: 'in_progress',
      priority: 'medium',
    }, TEST_TENANT_ID);
  });

  it('should return 400 when no updates provided', async () => {
    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({}),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
    expect(data.message).toBe('No updates provided');
    expect(TaskService.quickUpdateTask).not.toHaveBeenCalled();
  });

  it('should validate status values', async () => {
    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'invalid',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
    expect(data.message).toContain('Invalid status');
    expect(TaskService.quickUpdateTask).not.toHaveBeenCalled();
  });

  it('should validate priority values', async () => {
    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        priority: 'invalid',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
    expect(data.message).toContain('Invalid priority');
    expect(TaskService.quickUpdateTask).not.toHaveBeenCalled();
  });

  it('should return 404 when task not found', async () => {
    (TaskService.quickUpdateTask as jest.Mock).mockResolvedValue(null);

    const request = new NextRequest('http://localhost:3000/api/task/999/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'completed',
      }),
    });

    const response = await PATCH(request, { params: { id: '999' } });
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toBe('not_found');
    expect(data.message).toBe('Task not found');
  });

  it('should return 401 when not authenticated', async () => {
    const { getServerSession } = jest.requireMock('next-auth');
    getServerSession.mockResolvedValueOnce(null);

    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'completed',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe('unauthorized');
    expect(TaskService.quickUpdateTask).not.toHaveBeenCalled();
  });

  it('should handle database errors gracefully', async () => {
    (TaskService.quickUpdateTask as jest.Mock).mockRejectedValue(new Error('Database error'));

    const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'completed',
      }),
    });

    const response = await PATCH(request, { params: { id: '123' } });
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('internal_error');
    expect(data.message).toBe('Failed to update task');
  });
});

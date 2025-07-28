import { GET, PUT, DELETE } from '@/app/api/task/[id]/route';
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
    getTaskById: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn(),
  },
}));

describe('/api/task/[id]', () => {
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

  describe('GET /api/task/[id]', () => {
    it('should return a task by id', async () => {
      (TaskService.getTaskById as jest.Mock).mockResolvedValue(mockTask);

      const request = new NextRequest('http://localhost:3000/api/task/123');
      const response = await GET(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toEqual({
        success: true,
        task: mockTask,
      });
      expect(TaskService.getTaskById).toHaveBeenCalledWith('123', TEST_TENANT_ID);
    });

    it('should return 404 when task not found', async () => {
      (TaskService.getTaskById as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/task/999');
      const response = await GET(request, { params: { id: '999' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('not_found');
      expect(data.message).toBe('Task not found');
    });

    it('should return 401 when not authenticated', async () => {
      const { getServerSession } = jest.requireMock('next-auth');
      getServerSession.mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost:3000/api/task/123');
      const response = await GET(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('unauthorized');
      expect(TaskService.getTaskById).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/task/[id]', () => {
    it('should update a task', async () => {
      const updatedTask = { ...mockTask, title: 'Updated Task', status: 'completed' as const };
      (TaskService.updateTask as jest.Mock).mockResolvedValue(updatedTask);

      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify({
          title: 'Updated Task',
          status: 'completed',
        }),
      });

      const response = await PUT(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toEqual({
        success: true,
        task: updatedTask,
      });
      expect(TaskService.updateTask).toHaveBeenCalledWith('123', {
        title: 'Updated Task',
        status: 'completed',
      }, TEST_TENANT_ID);
    });

    it('should validate status values', async () => {
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify({
          status: 'invalid',
        }),
      });

      const response = await PUT(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toContain('Invalid status');
      expect(TaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should validate priority values', async () => {
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify({
          priority: 'invalid',
        }),
      });

      const response = await PUT(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toContain('Invalid priority');
      expect(TaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should return 404 when task not found', async () => {
      (TaskService.updateTask as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/task/999', {
        method: 'PUT',
        body: JSON.stringify({
          title: 'Updated Task',
        }),
      });

      const response = await PUT(request, { params: { id: '999' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('not_found');
      expect(data.message).toBe('Task not found');
    });

    it('should return 401 when not authenticated', async () => {
      const { getServerSession } = jest.requireMock('next-auth');
      getServerSession.mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify({
          title: 'Updated Task',
        }),
      });

      const response = await PUT(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('unauthorized');
      expect(TaskService.updateTask).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/task/[id]', () => {
    it('should delete a task', async () => {
      (TaskService.deleteTask as jest.Mock).mockResolvedValue(true);

      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE',
      });

      const response = await DELETE(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toEqual({
        success: true,
        message: 'Task deleted successfully',
      });
      expect(TaskService.deleteTask).toHaveBeenCalledWith('123', TEST_TENANT_ID);
    });

    it('should return 404 when task not found', async () => {
      (TaskService.deleteTask as jest.Mock).mockResolvedValue(false);

      const request = new NextRequest('http://localhost:3000/api/task/999', {
        method: 'DELETE',
      });

      const response = await DELETE(request, { params: { id: '999' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('not_found');
      expect(data.message).toBe('Task not found');
    });

    it('should return 401 when not authenticated', async () => {
      const { getServerSession } = jest.requireMock('next-auth');
      getServerSession.mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE',
      });

      const response = await DELETE(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('unauthorized');
      expect(TaskService.deleteTask).not.toHaveBeenCalled();
    });

    it('should handle database errors gracefully', async () => {
      (TaskService.deleteTask as jest.Mock).mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE',
      });

      const response = await DELETE(request, { params: { id: '123' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('internal_error');
      expect(data.message).toBe('Failed to delete task');
    });
  });
});

import { NextRequest } from 'next/server';
import { POST } from '@/app/api/task/[id]/quick-update/route';
import { TaskService } from '@/lib/db';
import { TEST_TENANT_ID } from '@/tests/fixtures/constants/test-constants';

// Mock dependencies
jest.mock('@/lib/db');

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

const mockTaskService = TaskService as jest.Mocked<typeof TaskService>;

describe('/api/task/[id]/quick-update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockTask = {
    id: '123',
    title: 'Test Task',
    description: 'Test Description',
    status: 'active' as const,
    priority: 'high' as const,
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:00:00Z',
    metadata: {},
  };

  const mockParams = Promise.resolve({ id: '123' });

  describe('POST', () => {
    it('should update task status successfully', async () => {
      const updatedTask = { ...mockTask, status: 'completed' as const };
      mockTaskService.updateTask.mockResolvedValue(updatedTask);

      const updates = { status: 'completed' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        status: 'completed',
      });
      expect(data).toEqual(updatedTask);
    });

    it('should update task priority successfully', async () => {
      const updatedTask = { ...mockTask, priority: 'urgent' as const };
      mockTaskService.updateTask.mockResolvedValue(updatedTask);

      const updates = { priority: 'urgent' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        priority: 'urgent',
      });
      expect(data).toEqual(updatedTask);
    });

    it('should update both status and priority', async () => {
      const updatedTask = { ...mockTask, status: 'completed' as const, priority: 'low' as const };
      mockTaskService.updateTask.mockResolvedValue(updatedTask);

      const updates = { status: 'completed', priority: 'low' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        status: 'completed',
        priority: 'low',
      });
      expect(data).toEqual(updatedTask);
    });

    it('should return 400 for invalid status', async () => {
      const updates = { status: 'invalid_status' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe(
        'Invalid status. Must be one of: inbox, active, completed, archived'
      );
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should return 400 for invalid priority', async () => {
      const updates = { priority: 'invalid_priority' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('Invalid priority. Must be one of: low, medium, high, urgent');
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should return 400 when no valid updates provided', async () => {
      const updates = {};

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('No valid updates provided');
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should return 400 when only invalid fields provided', async () => {
      const updates = { invalid_field: 'value', another_invalid: 'value' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('No valid updates provided');
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should handle valid status values', async () => {
      const validStatuses = ['inbox', 'active', 'completed', 'archived'];

      for (const status of validStatuses) {
        const updatedTask = { ...mockTask, status: status as any };
        mockTaskService.updateTask.mockResolvedValue(updatedTask);

        const updates = { status };

        const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
          method: 'POST',
          body: JSON.stringify(updates),
        });

        const response = await POST(request, { params: mockParams });

        expect(response.status).toBe(200);
        expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', { status });
      }
    });

    it('should handle valid priority values', async () => {
      const validPriorities = ['low', 'medium', 'high', 'urgent'];

      for (const priority of validPriorities) {
        const updatedTask = { ...mockTask, priority: priority as any };
        mockTaskService.updateTask.mockResolvedValue(updatedTask);

        const updates = { priority };

        const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
          method: 'POST',
          body: JSON.stringify(updates),
        });

        const response = await POST(request, { params: mockParams });

        expect(response.status).toBe(200);
        expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', { priority });
      }
    });

    it('should return 404 when task not found', async () => {
      mockTaskService.updateTask.mockRejectedValue(new Error('Task not found'));

      const updates = { status: 'completed' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('not_found');
      expect(data.message).toBe('Task not found');
    });

    it('should return 500 for database errors', async () => {
      mockTaskService.updateTask.mockRejectedValue(new Error('Database connection failed'));

      const updates = { status: 'completed' };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('internal_error');
      expect(data.message).toBe('Failed to update task');
    });

    it('should handle invalid JSON gracefully', async () => {
      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: 'invalid json',
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('internal_error');
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });

    it('should ignore undefined values and only process defined ones', async () => {
      const updatedTask = { ...mockTask, status: 'completed' as const };
      mockTaskService.updateTask.mockResolvedValue(updatedTask);

      const updates = { status: 'completed', priority: undefined };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });

      expect(response.status).toBe(200);
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        status: 'completed',
        // priority should not be included
      });
    });

    it('should handle null values as no updates', async () => {
      const updates = { status: null, priority: null };

      const request = new NextRequest('http://localhost:3000/api/task/123/quick-update', {
        method: 'POST',
        body: JSON.stringify(updates),
      });

      const response = await POST(request, { params: mockParams });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('bad_request');
      expect(data.message).toBe('No valid updates provided');
      expect(mockTaskService.updateTask).not.toHaveBeenCalled();
    });
  });
});

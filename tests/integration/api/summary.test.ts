import { GET } from '@/app/api/summary/route';
import { NextRequest } from 'next/server';
import { TaskService } from '@/lib/db';
import { TEST_TENANT_ID } from '@/tests/fixtures/constants/test-constants';

// Mock NextAuth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn().mockResolvedValue({
    user: {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      tenant_id: TEST_TENANT_ID
    }
  }),
}));

// Mock auth options
jest.mock('@/lib/auth-nextauth', () => ({
  authOptions: {},
  requireAuthentication: jest.fn((session) => session),
}));

// Mock the db module
jest.mock('@/lib/db', () => ({
  TaskService: {
    getSummary: jest.fn(),
  },
}));

describe('/api/summary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return summary stats for a valid date', async () => {
    const mockStats = {
      total: 10,
      completed: 5,
      pending: 3,
      in_progress: 2,
      overdue: 1,
      completion_rate: 50,
      productivity_score: 75,
    };

    (TaskService.getSummary as jest.Mock).mockResolvedValue(mockStats);

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockStats);
    expect(TaskService.getSummary).toHaveBeenCalledWith('2025-06-14', 'daily', TEST_TENANT_ID);
  });

  it('should return 400 for invalid date format', async () => {
    const request = new NextRequest('http://localhost:3000/api/summary?date=invalid-date');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
    expect(data.message).toBe('Invalid date format. Use YYYY-MM-DD');
    expect(TaskService.getSummary).not.toHaveBeenCalled();
  });

  it('should return stats for all types when type=all', async () => {
    const mockStats = {
      daily: { total: 10, completed: 5 },
      weekly: { total: 50, completed: 25 },
      monthly: { total: 200, completed: 100 },
    };

    (TaskService.getSummary as jest.Mock).mockResolvedValue(mockStats);

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14&type=all');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockStats);
    expect(TaskService.getSummary).toHaveBeenCalledWith('2025-06-14', 'weekly', TEST_TENANT_ID);
  });

  it('should return 401 when not authenticated', async () => {
    const { getServerSession } = jest.requireMock('next-auth');
    getServerSession.mockResolvedValueOnce(null);

    const request = new NextRequest('http://localhost:3000/api/summary');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe('unauthorized');
    expect(TaskService.getSummary).not.toHaveBeenCalled();
  });

  it('should handle database errors gracefully', async () => {
    (TaskService.getSummary as jest.Mock).mockRejectedValue(new Error('Database error'));

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('internal_error');
    expect(data.message).toBe('Failed to fetch summary stats');
  });

  it('should use current date when date parameter is not provided', async () => {
    const mockStats = { total: 5, completed: 2 };
    (TaskService.getSummary as jest.Mock).mockResolvedValue(mockStats);

    // Mock the current date
    const mockDate = new Date('2025-06-14');
    jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

    const request = new NextRequest('http://localhost:3000/api/summary');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.total).toBe(10);
    expect(TaskService.getSummary).toHaveBeenCalledWith('2025-06-14', 'daily', TEST_TENANT_ID);

    // Restore Date
    jest.restoreAllMocks();
  });
});

import { GET } from '@/app/api/summary/route';
import { NextRequest } from 'next/server';
import { TaskService } from '@/lib/db';

// Mock the auth module
jest.mock('@/lib/auth', () => ({
  getSessionFromRequest: jest.fn().mockResolvedValue('test-session-id'),
}));

// Mock the db module
jest.mock('@/lib/db', () => ({
  TaskService: {
    getSummaryStats: jest.fn(),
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

    (TaskService.getSummaryStats as jest.Mock).mockResolvedValue(mockStats);

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      success: true,
      stats: mockStats,
      date: '2025-06-14',
    });
    expect(TaskService.getSummaryStats).toHaveBeenCalledWith('2025-06-14');
  });

  it('should return 400 for invalid date format', async () => {
    const request = new NextRequest('http://localhost:3000/api/summary?date=invalid-date');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('bad_request');
    expect(data.message).toBe('Invalid date format. Use YYYY-MM-DD');
    expect(TaskService.getSummaryStats).not.toHaveBeenCalled();
  });

  it('should return stats for all types when type=all', async () => {
    const mockStats = {
      daily: { total: 10, completed: 5 },
      weekly: { total: 50, completed: 25 },
      monthly: { total: 200, completed: 100 },
    };

    (TaskService.getSummaryStats as jest.Mock).mockResolvedValue(mockStats);

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14&type=all');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      success: true,
      stats: mockStats,
      date: '2025-06-14',
    });
    expect(TaskService.getSummaryStats).toHaveBeenCalledWith('2025-06-14', 'all');
  });

  it('should return 401 when not authenticated', async () => {
    const { getSessionFromRequest } = jest.requireMock('@/lib/auth');
    getSessionFromRequest.mockResolvedValueOnce(null);

    const request = new NextRequest('http://localhost:3000/api/summary');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe('unauthorized');
    expect(TaskService.getSummaryStats).not.toHaveBeenCalled();
  });

  it('should handle database errors gracefully', async () => {
    (TaskService.getSummaryStats as jest.Mock).mockRejectedValue(new Error('Database error'));

    const request = new NextRequest('http://localhost:3000/api/summary?date=2025-06-14');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('internal_error');
    expect(data.message).toBe('Failed to fetch summary stats');
  });

  it('should use current date when date parameter is not provided', async () => {
    const mockStats = { total: 5, completed: 2 };
    (TaskService.getSummaryStats as jest.Mock).mockResolvedValue(mockStats);

    // Mock the current date
    const mockDate = new Date('2025-06-14');
    jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

    const request = new NextRequest('http://localhost:3000/api/summary');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.date).toBe('2025-06-14');
    expect(TaskService.getSummaryStats).toHaveBeenCalledWith('2025-06-14');

    // Restore Date
    jest.restoreAllMocks();
  });
});

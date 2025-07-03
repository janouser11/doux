import { NextRequest } from 'next/server';
import { GET } from '@/app/api/admin/payment-metrics/route';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

// Mock dependencies
jest.mock('next-auth');
jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn(),
  },
}));

describe('Payment Metrics API', () => {
  const mockGetServerSession = getServerSession as jest.MockedFunction<typeof getServerSession>;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ADMIN_EMAILS = 'admin@example.com,test@example.com';
  });

  it('should reject unauthenticated requests', async () => {
    mockGetServerSession.mockResolvedValue(null);

    const request = new NextRequest('http://localhost:3000/api/admin/payment-metrics');
    const response = await GET(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe('Unauthorized');
  });

  it('should reject non-admin users', async () => {
    mockGetServerSession.mockResolvedValue({
      user: { email: 'regular@example.com', id: '123', name: 'Regular User' },
    } as any);

    const request = new NextRequest('http://localhost:3000/api/admin/payment-metrics');
    const response = await GET(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe('Unauthorized');
  });

  it('should return metrics for admin users', async () => {
    mockGetServerSession.mockResolvedValue({
      user: { email: 'admin@example.com', id: '123', name: 'Admin User' },
    } as any);

    // Mock Supabase responses
    const mockUserCredits = [
      { subscription_tier: 'free', subscription_status: 'active', user_id: '1' },
      { subscription_tier: 'pro', subscription_status: 'active', user_id: '2' },
      { subscription_tier: 'free', subscription_status: 'expired', user_id: '3' },
    ];

    const mockFrom = jest.fn().mockReturnThis();
    const mockSelect = jest.fn().mockReturnThis();
    const mockOrder = jest.fn().mockReturnThis();
    const mockGte = jest.fn().mockReturnThis();
    const mockLimit = jest.fn().mockResolvedValue({ data: mockUserCredits, error: null });

    (supabaseAdmin.from as jest.Mock).mockImplementation(() => ({
      select: mockSelect,
      order: mockOrder,
      gte: mockGte,
      limit: mockLimit,
    }));

    const request = new NextRequest('http://localhost:3000/api/admin/payment-metrics?days=30');
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();

    // Verify response structure
    expect(data).toHaveProperty('overview');
    expect(data).toHaveProperty('tier_distribution');
    expect(data).toHaveProperty('subscription_status');
    expect(data).toHaveProperty('credit_usage');
    expect(data).toHaveProperty('conversion_metrics');
    expect(data).toHaveProperty('webhook_stats');
    expect(data).toHaveProperty('recent_events');
    expect(data).toHaveProperty('period');

    // Verify calculated metrics
    expect(data.overview.total_users).toBe(3);
    expect(data.overview.pro_users).toBe(1);
    expect(data.overview.free_users).toBe(2);
    expect(data.tier_distribution.total).toBe(3);
  });

  it('should handle database errors gracefully', async () => {
    mockGetServerSession.mockResolvedValue({
      user: { email: 'admin@example.com', id: '123', name: 'Admin User' },
    } as any);

    // Mock database error
    const mockFrom = jest.fn().mockReturnThis();
    const mockSelect = jest.fn().mockReturnThis();
    const mockOrder = jest.fn().mockResolvedValue({
      data: null,
      error: new Error('Database connection failed'),
    });

    (supabaseAdmin.from as jest.Mock).mockImplementation(() => ({
      select: mockSelect,
      order: mockOrder,
    }));

    const request = new NextRequest('http://localhost:3000/api/admin/payment-metrics');
    const response = await GET(request);

    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error).toBe('Failed to fetch payment metrics');
  });

  it('should support custom date ranges', async () => {
    mockGetServerSession.mockResolvedValue({
      user: { email: 'admin@example.com', id: '123', name: 'Admin User' },
    } as any);

    // Mock empty response
    (supabaseAdmin.from as jest.Mock).mockImplementation(() => ({
      select: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({ data: [], error: null }),
      gte: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue({ data: [], error: null }),
    }));

    const request = new NextRequest('http://localhost:3000/api/admin/payment-metrics?days=7');
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.period.days).toBe(7);
  });
});

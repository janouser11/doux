import {
  checkCredits,
  useCredit,
  getSubscriptionStatus,
  initializeUserCredits,
} from '@/lib/payment-credits';

// Mock the entire payment-credits module to avoid supabase initialization
jest.mock('@/lib/payment-credits', () => {
  const originalModule = jest.requireActual('@/lib/payment-credits');
  return {
    ...originalModule,
    checkCredits: jest.fn(),
    useCredit: jest.fn(),
    getSubscriptionStatus: jest.fn(),
    initializeUserCredits: jest.fn(),
  };
});

describe('Payment Credits Library', () => {
  let mockSupabase: any;

  beforeEach(() => {
    mockSupabase = {
      rpc: jest.fn(),
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(),
          })),
        })),
      })),
    };
    (createClient as jest.Mock).mockReturnValue(mockSupabase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('checkCredits', () => {
    it('should return credit status when user can use AI', async () => {
      const mockCreditStatus = {
        can_use_ai: true,
        credits_used: 3,
        daily_limit: 10,
        subscription_tier: 'free',
        reset_at: '2024-01-02T00:00:00Z',
        remaining: 7,
      };

      mockSupabase.rpc.mockResolvedValue({
        data: mockCreditStatus,
        error: null,
      });

      const result = await checkCredits('user-123');
      expect(result).toEqual(mockCreditStatus);
      expect(mockSupabase.rpc).toHaveBeenCalledWith('can_use_ai_operation', {
        p_user_id: 'user-123',
      });
    });

    it('should return error message when daily limit is reached', async () => {
      const mockCreditStatus = {
        can_use_ai: false,
        credits_used: 10,
        daily_limit: 10,
        subscription_tier: 'free',
        reset_at: '2024-01-02T00:00:00Z',
        remaining: 0,
      };

      mockSupabase.rpc.mockResolvedValue({
        data: mockCreditStatus,
        error: null,
      });

      const result = await checkCredits();
      expect(result.can_use_ai).toBe(false);
      expect(result.message).toContain('Daily limit reached');
      expect(result.upgrade_url).toBe('/upgrade');
    });

    it('should handle null userId for single-user mode', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: {
          can_use_ai: true,
          credits_used: 0,
          daily_limit: 10,
          subscription_tier: 'free',
          reset_at: '2024-01-02T00:00:00Z',
          remaining: 10,
        },
        error: null,
      });

      await checkCredits(null);
      expect(mockSupabase.rpc).toHaveBeenCalledWith('can_use_ai_operation', {
        p_user_id: null,
      });
    });

    it('should return safe defaults on error', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      });

      const result = await checkCredits();
      expect(result.can_use_ai).toBe(true);
      expect(result.credits_used).toBe(0);
      expect(result.daily_limit).toBe(10);
      expect(result.subscription_tier).toBe('free');
    });
  });

  describe('useCredit', () => {
    it('should deduct credit successfully', async () => {
      const mockCreditStatus = {
        can_use_ai: true,
        credits_used: 4,
        daily_limit: 10,
        subscription_tier: 'free',
        reset_at: '2024-01-02T00:00:00Z',
        remaining: 6,
      };

      mockSupabase.rpc.mockResolvedValue({
        data: mockCreditStatus,
        error: null,
      });

      const result = await useCredit('user-123');
      expect(result).toEqual(mockCreditStatus);
      expect(mockSupabase.rpc).toHaveBeenCalledWith('use_ai_credit', {
        p_user_id: 'user-123',
      });
    });

    it('should add warning message when credits are low', async () => {
      const mockCreditStatus = {
        can_use_ai: true,
        credits_used: 8,
        daily_limit: 10,
        subscription_tier: 'free',
        reset_at: '2024-01-02T00:00:00Z',
        remaining: 2,
      };

      mockSupabase.rpc.mockResolvedValue({
        data: mockCreditStatus,
        error: null,
      });

      const result = await useCredit();
      expect(result.message).toContain('Only 2 AI operations remaining');
    });

    it('should throw error when credit deduction fails', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Credit limit exceeded' },
      });

      await expect(useCredit()).rejects.toThrow('Failed to use credit');
    });
  });

  describe('getSubscriptionStatus', () => {
    it('should return subscription data', async () => {
      const mockSubscription = {
        id: 'sub-123',
        user_id: 'user-123',
        subscription_tier: 'pro',
        subscription_status: 'active',
        daily_limit: 100,
      };

      const mockFrom = {
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(() =>
              Promise.resolve({
                data: mockSubscription,
                error: null,
              })
            ),
          })),
        })),
      };
      mockSupabase.from.mockReturnValue(mockFrom);

      const result = await getSubscriptionStatus('user-123');
      expect(result).toEqual(mockSubscription);
    });

    it('should return null when subscription not found', async () => {
      const mockFrom = {
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(() =>
              Promise.resolve({
                data: null,
                error: { code: 'PGRST116' },
              })
            ),
          })),
        })),
      };
      mockSupabase.from.mockReturnValue(mockFrom);

      const result = await getSubscriptionStatus();
      expect(result).toBeNull();
    });
  });

  describe('initializeUserCredits', () => {
    it('should initialize credits successfully', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await initializeUserCredits('user-123');
      expect(result).toBe(true);
      expect(mockSupabase.rpc).toHaveBeenCalledWith('initialize_user_credits', {
        p_user_id: 'user-123',
      });
    });

    it('should return false on error', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Failed to initialize' },
      });

      const result = await initializeUserCredits();
      expect(result).toBe(false);
    });
  });
});

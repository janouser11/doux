import {
  validateSubscriptionIdFormat,
  verifySubscriptionExists,
  guardSubscriptionCreation
} from '../../diagnostic/services/prevention';
import { findSubscription } from '../../diagnostic/services/diagnostic';

// Mock the diagnostic module
jest.mock('../../diagnostic/services/diagnostic');

describe('Prevention Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('validateSubscriptionIdFormat', () => {
    it('should accept numeric subscription IDs', () => {
      const result = validateSubscriptionIdFormat('123456');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject test format IDs', () => {
      const result = validateSubscriptionIdFormat('sub_test_123_abc');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid subscription ID format');
    });

    it('should reject empty IDs', () => {
      const result = validateSubscriptionIdFormat('');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Subscription ID is required');
    });

    it('should reject alphanumeric IDs', () => {
      const result = validateSubscriptionIdFormat('123abc');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Expected numeric ID');
    });
  });

  describe('verifySubscriptionExists', () => {
    it('should verify existing subscriptions', async () => {
      (findSubscription as jest.Mock).mockResolvedValue({ 
        found: true,
        subscription: { id: '123456' }
      });

      const result = await verifySubscriptionExists('123456');
      expect(result.exists).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject non-existent subscriptions', async () => {
      (findSubscription as jest.Mock).mockResolvedValue({ 
        found: false 
      });

      const result = await verifySubscriptionExists('999999');
      expect(result.exists).toBe(false);
      expect(result.error).toContain('not found in Lemon Squeezy');
    });

    it('should reject invalid format before API call', async () => {
      const result = await verifySubscriptionExists('sub_test_123');
      
      expect(result.exists).toBe(false);
      expect(result.error).toContain('Invalid subscription ID format');
      expect(findSubscription).not.toHaveBeenCalled();
    });

    it('should handle API errors gracefully', async () => {
      (findSubscription as jest.Mock).mockRejectedValue(
        new Error('Network error')
      );

      const result = await verifySubscriptionExists('123456');
      expect(result.exists).toBe(false);
      expect(result.error).toContain('Failed to verify subscription: Network error');
    });
  });

  describe('guardSubscriptionCreation', () => {
    it('should allow valid subscriptions', async () => {
      (findSubscription as jest.Mock).mockResolvedValue({ 
        found: true,
        subscription: { id: '123456' }
      });

      await expect(guardSubscriptionCreation('123456')).resolves.not.toThrow();
    });

    it('should throw for non-existent subscriptions', async () => {
      (findSubscription as jest.Mock).mockResolvedValue({ 
        found: false 
      });

      await expect(guardSubscriptionCreation('999999'))
        .rejects.toThrow('Cannot store subscription: Subscription 999999 not found in Lemon Squeezy');
    });

    it('should throw for invalid format', async () => {
      await expect(guardSubscriptionCreation('sub_test_123'))
        .rejects.toThrow('Cannot store subscription: Invalid subscription ID format');
    });

    it('should throw on API errors', async () => {
      (findSubscription as jest.Mock).mockRejectedValue(
        new Error('API timeout')
      );

      await expect(guardSubscriptionCreation('123456'))
        .rejects.toThrow('Cannot store subscription: Failed to verify subscription: API timeout');
    });
  });
});
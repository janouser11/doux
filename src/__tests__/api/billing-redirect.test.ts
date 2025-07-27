import { NextRequest } from 'next/server';
import { POST as verifyCheckoutPOST } from '@/app/api/billing/verify-checkout/route';
import { POST as checkoutPOST } from '@/app/api/billing/checkout/route';

// Mock dependencies
jest.mock('@/lib/auth');
jest.mock('@supabase/supabase-js');
jest.mock('@lemonsqueezy/lemonsqueezy.js');

const mockGetSession = jest.fn();
const mockSupabaseClient = {
  from: jest.fn()
};
const mockLemonSqueezy = {
  lemonSqueezySetup: jest.fn(),
  createCheckout: jest.fn(),
  getCheckout: jest.fn()
};

// Setup mocks
jest.mock('@/lib/auth', () => ({
  getSession: () => mockGetSession()
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: () => mockSupabaseClient
}));

jest.mock('@lemonsqueezy/lemonsqueezy.js', () => mockLemonSqueezy);

describe('Redirect-Based Billing Security Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LEMONSQUEEZY_API_KEY = 'test-api-key';
    process.env.LEMONSQUEEZY_STORE_ID = 'test-store';
    process.env.LEMONSQUEEZY_VARIANT_ID = 'test-variant';
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
  });

  describe('Checkout Creation Security', () => {
    it('should include user_id in checkout custom data', async () => {
      const userId = 'user-123';
      mockGetSession.mockResolvedValue({ userId });
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { status: 'free' }
            })
          })
        })
      });

      mockLemonSqueezy.createCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              url: 'https://test.lemonsqueezy.com/checkout/abc123'
            }
          }
        }
      });

      const request = new NextRequest('http://localhost:3000/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({})
      });
      request.json = jest.fn().mockResolvedValue({});

      await checkoutPOST(request);

      expect(mockLemonSqueezy.createCheckout).toHaveBeenCalledWith(
        'test-store',
        'test-variant',
        expect.objectContaining({
          checkoutData: {
            custom: { user_id: userId }
          },
          checkoutOptions: expect.objectContaining({
            successUrl: `http://localhost:3000/billing/success?checkout_id={checkout_id}`,
            cancelUrl: `http://localhost:3000/billing`
          })
        })
      );
    });
  });

  describe('Checkout Verification Security', () => {
    const validUserId = 'user-123';
    const validCheckoutId = 'checkout-abc123';
    const validSubscriptionId = 'sub-456';

    beforeEach(() => {
      mockGetSession.mockResolvedValue({ userId: validUserId });
    });

    it('should prevent processing same checkout twice', async () => {
      // Mock existing subscription with same checkout_id
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: {
                checkout_id: validCheckoutId,
                lemon_squeezy_subscription_id: validSubscriptionId,
                status: 'active'
              }
            })
          })
        })
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      const data = await response.json();

      expect(data.success).toBe(true);
      expect(data.message).toBe('Payment already processed');
      expect(mockLemonSqueezy.getCheckout).not.toHaveBeenCalled();
    });

    it('should reject checkout that does not belong to current user', async () => {
      // Mock no existing subscription
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null
            })
          })
        })
      });

      // Mock Lemon Squeezy checkout with different user_id
      mockLemonSqueezy.getCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              status: 'paid',
              subscription_id: validSubscriptionId,
              custom_data: {
                user_id: 'different-user-456' // Different user!
              },
              urls: {
                customer_portal: 'https://portal.url'
              }
            }
          }
        }
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      expect(response.status).toBe(401);
      
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.status).toBe('failed');
    });

    it('should reject unpaid checkout', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null
            })
          })
        })
      });

      mockLemonSqueezy.getCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              status: 'open', // Not paid yet
              custom_data: {
                user_id: validUserId
              }
            }
          }
        }
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      const data = await response.json();

      expect(data.success).toBe(false);
      expect(data.status).toBe('pending');
      expect(data.message).toBe('Payment not completed yet');
    });

    it('should handle Lemon Squeezy API errors gracefully', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null
            })
          })
        })
      });

      mockLemonSqueezy.getCheckout.mockResolvedValue({
        error: 'API Error',
        data: null
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      expect(response.status).toBe(503);
      
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.status).toBe('failed');
    });

    it('should successfully verify valid paid checkout', async () => {
      // Mock no existing subscription
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null
            })
          })
        }),
        upsert: jest.fn().mockResolvedValue({ error: null })
      });

      // Mock valid paid checkout
      mockLemonSqueezy.getCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              status: 'paid',
              subscription_id: validSubscriptionId,
              custom_data: {
                user_id: validUserId
              },
              urls: {
                customer_portal: 'https://portal.url'
              }
            }
          }
        }
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.status).toBe('active');
      expect(data.subscriptionId).toBe(validSubscriptionId);

      // Verify database update
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions');
      expect(mockSupabaseClient.from().upsert).toHaveBeenCalledWith({
        user_id: validUserId,
        lemon_squeezy_subscription_id: validSubscriptionId,
        checkout_id: validCheckoutId,
        status: 'active',
        customer_portal_url: 'https://portal.url',
        updated_at: expect.any(String)
      }, {
        onConflict: 'user_id'
      });
    });

    it('should require authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: validCheckoutId })
      });

      const response = await verifyCheckoutPOST(request);
      expect(response.status).toBe(401);
    });

    it('should require checkout_id parameter', async () => {
      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({}) // Missing checkoutId
      });

      const response = await verifyCheckoutPOST(request);
      expect(response.status).toBe(400);
      
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toBe('Missing checkout ID');
    });
  });

  describe('URL Manipulation Prevention', () => {
    it('should prevent fake checkout_id in URL parameters', async () => {
      // This test verifies that URL parameters are not trusted
      // All verification must go through the API with proper authentication
      
      mockGetSession.mockResolvedValue({ userId: 'user-123' });
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: null })
          })
        })
      });

      // Mock Lemon Squeezy returning 'not found' for fake checkout
      mockLemonSqueezy.getCheckout.mockResolvedValue({
        error: 'Checkout not found',
        data: null
      });

      const request = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: 'fake-checkout-id' })
      });

      const response = await verifyCheckoutPOST(request);
      expect(response.status).toBe(503); // Lemon Squeezy error
      
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.status).toBe('failed');
    });
  });
});
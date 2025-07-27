import { NextRequest } from 'next/server';
import { GET as billingStatusGET } from '@/app/api/billing/status/route';
import { POST as checkoutPOST } from '@/app/api/billing/checkout/route';
import { POST as verifyCheckoutPOST } from '@/app/api/billing/verify-checkout/route';
import { POST as cancelPOST } from '@/app/api/billing/cancel/route';

// Mock all dependencies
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
  getCheckout: jest.fn(),
  cancelSubscription: jest.fn()
};

// Setup mocks
jest.mock('@/lib/auth', () => ({
  getSession: () => mockGetSession()
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: () => mockSupabaseClient
}));

jest.mock('@lemonsqueezy/lemonsqueezy.js', () => mockLemonSqueezy);

describe('End-to-End Billing Flow', () => {
  const testUserId = 'user-123';
  const testCheckoutId = 'checkout-abc123';
  const testSubscriptionId = 'sub-456';
  const testPortalUrl = 'https://test.lemonsqueezy.com/portal';

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LEMONSQUEEZY_API_KEY = 'test-api-key';
    process.env.LEMONSQUEEZY_STORE_ID = 'test-store';
    process.env.LEMONSQUEEZY_VARIANT_ID = 'test-variant';
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    
    mockGetSession.mockResolvedValue({ userId: testUserId });
  });

  describe('Complete Upgrade Flow', () => {
    it('should complete full upgrade flow: free → checkout → verify → active', async () => {
      // Step 1: User starts on free plan
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { status: 'free', user_id: testUserId },
              error: null
            })
          })
        }),
        insert: jest.fn().mockResolvedValue({ error: null }),
        upsert: jest.fn().mockResolvedValue({ error: null })
      });

      const statusRequest = new NextRequest('http://localhost:3000/api/billing/status');
      const statusResponse = await billingStatusGET(statusRequest);
      const statusData = await statusResponse.json();

      expect(statusData.status).toBe('free');
      expect(statusData.canCancel).toBe(false);

      // Step 2: User creates checkout session  
      mockLemonSqueezy.createCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              url: `https://test.lemonsqueezy.com/checkout/${testCheckoutId}`
            }
          }
        }
      });

      const checkoutRequest = new NextRequest('http://localhost:3000/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({})
      });
      checkoutRequest.json = jest.fn().mockResolvedValue({});

      const checkoutResponse = await checkoutPOST(checkoutRequest);
      const checkoutData = await checkoutResponse.json();

      expect(checkoutResponse.status).toBe(200);
      expect(checkoutData.checkoutUrl).toBe(`https://test.lemonsqueezy.com/checkout/${testCheckoutId}`);

      // Verify checkout was created with correct parameters
      expect(mockLemonSqueezy.createCheckout).toHaveBeenCalledWith(
        'test-store',
        'test-variant',
        expect.objectContaining({
          checkoutData: {
            custom: { user_id: testUserId }
          },
          checkoutOptions: expect.objectContaining({
            successUrl: `http://localhost:3000/billing/success?checkout_id={checkout_id}`,
            cancelUrl: `http://localhost:3000/billing`
          })
        })
      );

      // Step 3: User completes payment and gets redirected
      // Mock no existing subscription (first time verification)
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null // No existing subscription
            })
          })
        }),
        upsert: jest.fn().mockResolvedValue({ error: null })
      });

      // Mock successful payment verification from Lemon Squeezy
      mockLemonSqueezy.getCheckout.mockResolvedValue({
        data: {
          data: {
            attributes: {
              status: 'paid',
              subscription_id: testSubscriptionId,
              custom_data: {
                user_id: testUserId
              },
              urls: {
                customer_portal: testPortalUrl
              }
            }
          }
        }
      });

      const verifyRequest = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: testCheckoutId })
      });

      const verifyResponse = await verifyCheckoutPOST(verifyRequest);
      const verifyData = await verifyResponse.json();

      expect(verifyResponse.status).toBe(200);
      expect(verifyData.success).toBe(true);
      expect(verifyData.status).toBe('active');
      expect(verifyData.subscriptionId).toBe(testSubscriptionId);

      // Step 4: Verify database was updated correctly
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions');
      expect(mockSupabaseClient.from().upsert).toHaveBeenCalledWith({
        user_id: testUserId,
        lemon_squeezy_subscription_id: testSubscriptionId,
        checkout_id: testCheckoutId,
        status: 'active',
        customer_portal_url: testPortalUrl,
        updated_at: expect.any(String)
      }, {
        onConflict: 'user_id'
      });

      // Step 5: Check status shows Pro plan
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: {
                status: 'active',
                lemon_squeezy_subscription_id: testSubscriptionId,
                customer_portal_url: testPortalUrl
              },
              error: null
            })
          })
        })
      });

      const finalStatusRequest = new NextRequest('http://localhost:3000/api/billing/status');
      const finalStatusResponse = await billingStatusGET(finalStatusRequest);
      const finalStatusData = await finalStatusResponse.json();

      expect(finalStatusData.status).toBe('active');
      expect(finalStatusData.subscriptionId).toBe(testSubscriptionId);
      expect(finalStatusData.canCancel).toBe(true);
    });
  });

  describe('Complete Cancellation Flow', () => {
    it('should complete full cancellation flow: active → cancel → cancelled', async () => {
      // Step 1: User has active subscription
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: {
                status: 'active',
                user_id: testUserId,
                lemon_squeezy_subscription_id: testSubscriptionId,
                customer_portal_url: testPortalUrl
              },
              error: null
            })
          })
        }),
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null })
        })
      });

      // Step 2: User requests cancellation
      mockLemonSqueezy.cancelSubscription.mockResolvedValue({
        error: null
      });

      const cancelRequest = new NextRequest('http://localhost:3000/api/billing/cancel', {
        method: 'POST'
      });

      const cancelResponse = await cancelPOST(cancelRequest);
      const cancelData = await cancelResponse.json();

      expect(cancelResponse.status).toBe(200);
      expect(cancelData.success).toBe(true);
      expect(cancelData.message).toContain('cancelled successfully');

      // Step 3: Verify Lemon Squeezy was called
      expect(mockLemonSqueezy.cancelSubscription).toHaveBeenCalledWith(testSubscriptionId);

      // Step 4: Verify database was updated immediately
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions');
      expect(mockSupabaseClient.from().update).toHaveBeenCalledWith({
        status: 'cancelled',
        updated_at: expect.any(String)
      });
      expect(mockSupabaseClient.from().update().eq).toHaveBeenCalledWith('user_id', testUserId);
    });
  });

  describe('Duplicate Processing Prevention', () => {
    it('should handle duplicate checkout verification gracefully', async () => {
      // Mock existing subscription with same checkout_id
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: {
                checkout_id: testCheckoutId,
                lemon_squeezy_subscription_id: testSubscriptionId,
                status: 'active'
              }
            })
          })
        })
      });

      const verifyRequest = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: testCheckoutId })
      });

      const verifyResponse = await verifyCheckoutPOST(verifyRequest);
      const verifyData = await verifyResponse.json();

      expect(verifyResponse.status).toBe(200);
      expect(verifyData.success).toBe(true);
      expect(verifyData.message).toBe('Payment already processed');

      // Should not call Lemon Squeezy API again
      expect(mockLemonSqueezy.getCheckout).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle checkout creation failures', async () => {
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
        error: 'API Error',
        data: null
      });

      const checkoutRequest = new NextRequest('http://localhost:3000/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({})
      });
      checkoutRequest.json = jest.fn().mockResolvedValue({});

      const checkoutResponse = await checkoutPOST(checkoutRequest);
      expect(checkoutResponse.status).toBe(500);

      const checkoutData = await checkoutResponse.json();
      expect(checkoutData.error).toContain('Failed to create checkout session');
    });

    it('should handle verification failures', async () => {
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
        error: 'Checkout not found',
        data: null
      });

      const verifyRequest = new NextRequest('http://localhost:3000/api/billing/verify-checkout', {
        method: 'POST',
        body: JSON.stringify({ checkoutId: 'invalid-checkout' })
      });

      const verifyResponse = await verifyCheckoutPOST(verifyRequest);
      expect(verifyResponse.status).toBe(503);

      const verifyData = await verifyResponse.json();
      expect(verifyData.success).toBe(false);
      expect(verifyData.status).toBe('failed');
    });
  });
});
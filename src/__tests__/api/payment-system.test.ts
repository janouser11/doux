/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';
import { POST as webhookHandler } from '@/app/api/webhooks/lemonsqueezy/route';
import { POST as checkoutHandler } from '@/app/api/subscription/checkout/route';
import { GET as statusHandler } from '@/app/api/subscription/status/route';
import { DELETE as cancelHandler } from '@/app/api/subscription/cancel/route';
import { GET as creditsHandler } from '@/app/api/user/credits/route';
import crypto from 'crypto';

// Mock Next.js modules
jest.mock('next/server', () => ({
  NextRequest: jest.fn(),
  NextResponse: {
    json: jest.fn((data, init) => ({
      json: async () => data,
      status: init?.status || 200,
      ok: init?.status ? init.status >= 200 && init.status < 300 : true,
    })),
  },
}));

// Mock Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
      upsert: jest.fn(() => Promise.resolve({ data: null, error: null })),
      update: jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    })),
    rpc: jest.fn(),
  })),
}));

// Mock auth
jest.mock('@/lib/auth', () => ({
  requireAuth: jest.fn(() => null),
  getSessionFromCookie: jest.fn(() =>
    Promise.resolve({ authenticated: true, userId: 'test-user' })
  ),
}));

// Mock fetch for LemonSqueezy API calls
global.fetch = jest.fn();

describe('Payment System API Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LEMONSQUEEZY_WEBHOOK_SECRET = 'test-secret';
    process.env.LEMONSQUEEZY_API_KEY = 'test-api-key';
    process.env.LEMONSQUEEZY_STORE_ID = '12345';
    process.env.LEMONSQUEEZY_VARIANT_ID = '67890';
  });

  describe('Webhook Handler', () => {
    const createWebhookPayload = (eventName: string) => ({
      meta: {
        event_name: eventName,
        webhook_id: 'webhook_123',
        test_mode: false,
      },
      data: {
        type: 'subscriptions',
        id: 'sub_123',
        attributes: {
          store_id: 12345,
          customer_id: 456,
          order_id: 789,
          product_id: 111,
          variant_id: 222,
          product_name: 'Doux Pro',
          variant_name: 'Monthly',
          user_email: 'test@example.com',
          user_name: 'Test User',
          status: 'active',
          status_formatted: 'Active',
          card_brand: 'visa',
          card_last_four: '4242',
          pause: null,
          cancelled: false,
          trial_ends_at: null,
          billing_anchor: 1,
          first_subscription_item: {
            id: 1,
            subscription_id: 123,
            price_id: 456,
            quantity: 1,
            created_at: '2024-01-01',
            updated_at: '2024-01-01',
          },
          urls: {
            update_payment_method: 'https://example.com/update',
            customer_portal: 'https://example.com/portal',
          },
          renews_at: '2024-02-01',
          ends_at: null,
          created_at: '2024-01-01',
          updated_at: '2024-01-01',
          test_mode: false,
        },
      },
    });

    const createSignature = (payload: string, secret: string) => {
      const hmac = crypto.createHmac('sha256', secret);
      return hmac.update(payload).digest('hex');
    };

    it('should reject webhook without signature', async () => {
      const payload = JSON.stringify(createWebhookPayload('subscription_created'));
      const request = {
        headers: new Map(),
        text: async () => payload,
      } as unknown as NextRequest;

      const response = await webhookHandler(request);
      expect(response.status).toBe(401);
    });

    it('should reject webhook with invalid signature', async () => {
      const payload = JSON.stringify(createWebhookPayload('subscription_created'));
      const request = {
        headers: new Map([['x-signature', 'invalid-signature']]),
        text: async () => payload,
      } as unknown as NextRequest;

      const response = await webhookHandler(request);
      expect(response.status).toBe(401);
    });

    it('should accept webhook with valid signature', async () => {
      const payload = JSON.stringify(createWebhookPayload('subscription_created'));
      const signature = createSignature(payload, 'test-secret');

      // Mock the RPC call
      const { createClient } = require('@supabase/supabase-js');
      const mockRpc = jest.fn().mockResolvedValue({ data: null, error: null });
      createClient.mockReturnValue({
        rpc: mockRpc,
        from: jest.fn(() => ({
          upsert: jest.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      });

      const request = {
        headers: new Map([['x-signature', signature]]),
        text: async () => payload,
      } as unknown as NextRequest;

      const response = await webhookHandler(request);
      expect(response.status).toBe(200);
      expect(mockRpc).toHaveBeenCalledWith('update_subscription_status', expect.any(Object));
    });

    it('should handle unhandled event types', async () => {
      const payload = JSON.stringify({
        ...createWebhookPayload('unknown_event'),
        meta: { event_name: 'unknown_event', webhook_id: 'webhook_123', test_mode: false },
      });
      const signature = createSignature(payload, 'test-secret');

      const request = {
        headers: new Map([['x-signature', signature]]),
        text: async () => payload,
      } as unknown as NextRequest;

      const response = await webhookHandler(request);
      expect(response.status).toBe(200);
    });
  });

  describe('Checkout Handler', () => {
    it('should create checkout session', async () => {
      const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            id: 'checkout_123',
            attributes: {
              url: 'https://lemonsqueezy.com/checkout/123',
            },
          },
        }),
      } as Response);

      const request = {
        json: async () => ({ returnUrl: 'https://doux.today/success' }),
      } as NextRequest;

      const response = await checkoutHandler(request);
      const data = await response.json();

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/checkouts'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-api-key',
          }),
        })
      );
      expect(data.checkoutUrl).toBe('https://lemonsqueezy.com/checkout/123');
    });

    it('should reject checkout without return URL', async () => {
      const request = {
        json: async () => ({}),
      } as NextRequest;

      const response = await checkoutHandler(request);
      expect(response.status).toBe(400);
    });
  });

  describe('Credits Handler', () => {
    it('should return credit status', async () => {
      const { createClient } = require('@supabase/supabase-js');
      const mockRpc = jest.fn().mockResolvedValue({
        data: {
          can_use_ai: true,
          credits_used: 3,
          daily_limit: 10,
          subscription_tier: 'free',
          reset_at: '2024-01-02T00:00:00Z',
          remaining: 7,
        },
        error: null,
      });
      createClient.mockReturnValue({ rpc: mockRpc });

      const request = {} as NextRequest;
      const response = await creditsHandler(request);
      const data = await response.json();

      expect(mockRpc).toHaveBeenCalledWith('can_use_ai_operation', { p_user_id: null });
      expect(data).toEqual({
        credits_used: 3,
        daily_limit: 10,
        subscription_tier: 'free',
        reset_at: '2024-01-02T00:00:00Z',
        can_use_ai: true,
        remaining: 7,
      });
    });
  });

  describe('Subscription Status Handler', () => {
    it('should return subscription status', async () => {
      const { createClient } = require('@supabase/supabase-js');
      const mockRpc = jest.fn().mockResolvedValue({
        data: {
          can_use_ai: true,
          credits_used: 5,
          remaining: 5,
          reset_at: '2024-01-02T00:00:00Z',
        },
        error: null,
      });

      createClient.mockReturnValue({
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              single: jest.fn(() =>
                Promise.resolve({
                  data: {
                    subscription_tier: 'pro',
                    subscription_status: 'active',
                    daily_limit: 100,
                  },
                  error: null,
                })
              ),
            })),
          })),
        })),
        rpc: mockRpc,
      });

      const request = {} as NextRequest;
      const response = await statusHandler(request);
      const data = await response.json();

      expect(data.subscription).toMatchObject({
        tier: 'pro',
        status: 'active',
        dailyLimit: 100,
      });
    });
  });

  describe('Cancel Subscription Handler', () => {
    it('should cancel subscription', async () => {
      const { createClient } = require('@supabase/supabase-js');
      createClient.mockReturnValue({
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              single: jest.fn(() =>
                Promise.resolve({
                  data: {
                    subscription_id: 'sub_123',
                    subscription_status: 'active',
                  },
                  error: null,
                })
              ),
            })),
          })),
          update: jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null })),
          })),
        })),
      });

      const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => '',
      } as Response);

      const request = {} as NextRequest;
      const response = await cancelHandler(request);
      const data = await response.json();

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/subscriptions/sub_123'),
        expect.objectContaining({
          method: 'DELETE',
        })
      );
      expect(data.message).toBe('Subscription cancelled successfully');
    });

    it('should handle no active subscription', async () => {
      const { createClient } = require('@supabase/supabase-js');
      createClient.mockReturnValue({
        from: jest.fn(() => ({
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
        })),
      });

      const request = {} as NextRequest;
      const response = await cancelHandler(request);
      expect(response.status).toBe(404);
    });
  });
});

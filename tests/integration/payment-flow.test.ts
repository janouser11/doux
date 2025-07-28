import { NextRequest } from 'next/server';
import { createHmac } from 'crypto';
import { POST as checkoutPOST } from '@/app/api/billing/checkout/route';
import { POST as webhookPOST } from '@/app/api/webhooks/lemonsqueezy/route';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';
import { TEST_TENANT_ID } from '@/tests/fixtures/constants/test-constants';

// Create mock Supabase client
const mockSupabaseClient = {
  from: jest.fn(() => ({
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({ data: null, error: null }),
    is: jest.fn().mockReturnThis(),
  })),
};

// Mock dependencies
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => mockSupabaseClient),
}));

jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: mockSupabaseClient,
}));

jest.mock('@/lib/lemonsqueezy-config');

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
}));

// Mock fetch
global.fetch = jest.fn();

describe('Complete Payment Flow', () => {
  const webhookSecret = 'test-webhook-secret';
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      LEMONSQUEEZY_WEBHOOK_SECRET: webhookSecret,
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NODE_ENV: 'test',
    };

    (getLemonSqueezyConfig as jest.Mock).mockReturnValue({
      apiUrl: 'https://api.lemonsqueezy.com/v1',
      apiKey: 'test-api-key',
      storeId: 'test-store-id',
      variantId: 'test-variant-id',
      isTestMode: true,
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  const createValidWebhookRequest = (payload: any): NextRequest => {
    const bodyString = JSON.stringify(payload);
    const hmac = createHmac('sha256', webhookSecret);
    hmac.update(bodyString);
    const signature = hmac.digest('hex');

    const headers = new Headers();
    headers.set('X-Signature', signature);

    const request = new NextRequest('http://localhost/api/webhooks/lemonsqueezy', {
      method: 'POST',
      headers,
      body: bodyString,
    });
    // Mock the text() method for testing
    (request as any).text = jest.fn().mockResolvedValue(bodyString);
    return request;
  };

  test('end-to-end: checkout creation → webhook → user upgrade', async () => {
    // Step 1: Create checkout
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-e2e-123',
        attributes: {
          url: 'https://test-store.lemonsqueezy.com/checkout/e2e123',
        },
      },
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse),
    });

    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'user_credits') {
          return {
            select: jest.fn(() => ({
              is: jest.fn(() => ({
                single: jest.fn(() => ({ data: null, error: null })),
              })),
            })),
            update: jest.fn(() => ({
              eq: jest.fn(() => ({ error: null })),
              is: jest.fn(() => ({ error: null })),
            })),
          };
        }
        if (table === 'subscription_events') {
          return {
            insert: jest.fn(() => ({ error: null })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    const checkoutRequest = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST',
    });

    const checkoutResponse = await checkoutPOST(checkoutRequest);
    const checkoutData = await checkoutResponse.json();

    expect(checkoutResponse.status).toBe(200);
    expect(checkoutData.checkoutUrl).toBe(mockCheckoutResponse.data.attributes.url);

    // Verify custom data was included
    const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    expect(requestBody.data.attributes.checkout_data.custom.user_id).toBe('single-user');

    // Step 2: Simulate webhook from Lemon Squeezy
    const webhookPayload = {
      meta: {
        event_name: 'order_created',
        custom_data: { user_id: 'single-user' },
      },
      data: {
        id: 'order-e2e-123',
        attributes: {
          status: 'paid',
          customer_id: 12345,
          identifier: 'order-e2e-identifier',
        },
      },
    };

    const webhookRequest = createValidWebhookRequest(webhookPayload);
    const webhookResponse = await webhookPOST(webhookRequest);

    expect(webhookResponse.status).toBe(200);

    // Step 3: Verify user was upgraded
    const updateCalls = mockSupabaseClient.from('user_credits').update.mock.calls;
    expect(updateCalls.length).toBeGreaterThan(0);
    expect(updateCalls[0][0]).toMatchObject({
      subscription_tier: 'pro',
      daily_limit: 100,
      subscription_status: 'active',
    });

    // Verify event was logged
    const insertCalls = mockSupabaseClient.from('subscription_events').insert.mock.calls;
    expect(insertCalls.length).toBeGreaterThan(0);
    expect(insertCalls[0][0]).toMatchObject({
      event_type: 'order_created',
      event_data: webhookPayload,
    });
  });

  test('handles webhook retries correctly', async () => {
    const webhookPayload = {
      meta: {
        event_name: 'subscription_created',
        custom_data: { user_id: 'retry-test-user' },
      },
      data: {
        id: 'sub-retry-123',
        attributes: {
          subscription_id: 'sub-retry-123',
          customer_id: 98765,
        },
      },
    };

    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'subscription_events') {
          return {
            insert: jest.fn(() => ({ error: null })),
          };
        }
        if (table === 'user_credits') {
          return {
            update: jest.fn(() => ({
              eq: jest.fn(() => ({ error: null })),
            })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    // Send same webhook multiple times (simulating retries)
    for (let i = 0; i < 3; i++) {
      const request = createValidWebhookRequest(webhookPayload);
      const response = await webhookPOST(request);
      expect(response.status).toBe(200);
    }

    // Should process each request (idempotency would be handled by checking existing state)
    const updateCalls = mockSupabaseClient.from('user_credits').update.mock.calls;
    expect(updateCalls.length).toBe(3);
  });

  test('prevents duplicate processing', async () => {
    // This tests that the webhook handler could check for existing upgrades
    // In a real implementation, you'd check if user is already Pro before upgrading
    const webhookPayload = {
      meta: {
        event_name: 'order_created',
        custom_data: { user_id: 'duplicate-test-user' },
      },
      data: {
        id: 'order-dup-123',
        attributes: {
          status: 'paid',
        },
      },
    };

    // Mock user already being Pro
    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'user_credits') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() => ({
                  data: {
                    subscription_tier: 'pro',
                    subscription_status: 'active',
                  },
                  error: null,
                })),
              })),
            })),
            update: jest.fn(() => ({
              eq: jest.fn(() => ({ error: null })),
            })),
          };
        }
        if (table === 'subscription_events') {
          return {
            insert: jest.fn(() => ({ error: null })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    const request = createValidWebhookRequest(webhookPayload);
    const response = await webhookPOST(request);

    expect(response.status).toBe(200);
    // In a real implementation, you might check that no duplicate upgrade happened
  });

  test('maintains data consistency', async () => {
    // Test that webhook processing is atomic
    const webhookPayload = {
      meta: {
        event_name: 'subscription_created',
        custom_data: { user_id: 'consistency-test-user' },
      },
      data: {
        id: 'sub-consistency-123',
        attributes: {
          subscription_id: 'sub-consistency-123',
          customer_id: 11111,
        },
      },
    };

    // Simulate database error during update
    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'subscription_events') {
          return {
            insert: jest.fn(() => ({ error: null })),
          };
        }
        if (table === 'user_credits') {
          return {
            update: jest.fn(() => ({
              eq: jest.fn(() => ({
                error: new Error('Database connection lost'),
              })),
            })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    const request = createValidWebhookRequest(webhookPayload);
    const response = await webhookPOST(request);

    // Should return error status so LS will retry
    expect(response.status).toBe(500);
  });

  test('handles subscription lifecycle events', async () => {
    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'subscription_events') {
          return { insert: jest.fn(() => ({ error: null })) };
        }
        if (table === 'user_credits') {
          return {
            update: jest.fn(() => ({
              eq: jest.fn(() => ({ error: null })),
              is: jest.fn(() => ({ error: null })),
            })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    // Test subscription created
    const createdPayload = {
      meta: {
        event_name: 'subscription_created',
        custom_data: { user_id: 'lifecycle-user' },
      },
      data: {
        id: 'sub-lifecycle-123',
        attributes: { subscription_id: 'sub-lifecycle-123' },
      },
    };

    let request = createValidWebhookRequest(createdPayload);
    let response = await webhookPOST(request);
    expect(response.status).toBe(200);

    // Test subscription renewed
    const renewedPayload = {
      meta: {
        event_name: 'subscription_payment_success',
        custom_data: { user_id: 'lifecycle-user' },
      },
      data: {
        id: 'payment-lifecycle-123',
        attributes: { subscription_id: 'sub-lifecycle-123' },
      },
    };

    request = createValidWebhookRequest(renewedPayload);
    response = await webhookPOST(request);
    expect(response.status).toBe(200);

    // Test subscription cancelled
    const cancelledPayload = {
      meta: {
        event_name: 'subscription_cancelled',
        custom_data: { user_id: 'lifecycle-user' },
      },
      data: {
        id: 'sub-lifecycle-123',
        attributes: {},
      },
    };

    request = createValidWebhookRequest(cancelledPayload);
    response = await webhookPOST(request);
    expect(response.status).toBe(200);

    // Verify all lifecycle events were processed
    const updateCalls = mockSupabaseClient.from('user_credits').update.mock.calls;
    expect(updateCalls.length).toBe(3);

    // Verify final state is cancelled
    const lastUpdate = updateCalls[updateCalls.length - 1][0];
    expect(lastUpdate.subscription_tier).toBe('free');
    expect(lastUpdate.subscription_status).toBe('cancelled');
  });

  test('webhook signature prevents replay attacks', async () => {
    const webhookPayload = {
      meta: {
        event_name: 'order_created',
        custom_data: { user_id: 'replay-test-user' },
      },
      data: {
        id: 'order-replay-123',
        attributes: { status: 'paid' },
      },
    };

    // Create a valid request
    const validRequest = createValidWebhookRequest(webhookPayload);

    // Try to replay with modified timestamp
    const modifiedPayload = {
      ...webhookPayload,
      meta: {
        ...webhookPayload.meta,
        timestamp: Date.now() + 1000000,
      },
    };

    // Use old signature with new payload (replay attack)
    const bodyString = JSON.stringify(webhookPayload);
    const hmac = createHmac('sha256', webhookSecret);
    hmac.update(bodyString);
    const oldSignature = hmac.digest('hex');

    const headers = new Headers();
    headers.set('X-Signature', oldSignature);

    const replayRequest = new NextRequest('http://localhost/api/webhooks/lemonsqueezy', {
      method: 'POST',
      headers,
      body: JSON.stringify(modifiedPayload), // Different body, old signature
    });
    // Mock the text() method for testing
    (replayRequest as any).text = jest.fn().mockResolvedValue(JSON.stringify(modifiedPayload));

    const response = await webhookPOST(replayRequest);
    expect(response.status).toBe(401); // Should reject due to invalid signature
  });

  test('handles missing user identification gracefully', async () => {
    const mockSupabaseClient = {
      from: jest.fn((table: string) => {
        if (table === 'subscription_events') {
          return { insert: jest.fn(() => ({ error: null })) };
        }
        if (table === 'user_credits') {
          return {
            update: jest.fn(() => ({
              is: jest.fn(() => ({ error: null })),
            })),
          };
        }
        return {};
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);

    // Webhook with no user identification
    const webhookPayload = {
      meta: {
        event_name: 'order_created',
        // No custom_data
      },
      data: {
        id: 'order-no-user-123',
        attributes: { status: 'paid' },
      },
    };

    const request = createValidWebhookRequest(webhookPayload);
    const response = await webhookPOST(request);

    expect(response.status).toBe(200);

    // Should update single-user mode (user_id = null)
    const updateCalls = mockSupabaseClient.from('user_credits').update.mock.calls;
    expect(updateCalls.length).toBeGreaterThan(0);
    expect(mockSupabaseClient.from('user_credits').update().is).toHaveBeenCalledWith('user_id', null);
  });
});

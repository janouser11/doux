import { NextRequest } from 'next/server';
import { createHmac } from 'crypto';
import { POST } from '@/app/api/webhooks/lemonsqueezy/route';
import { createClient } from '@/lib/supabase';

// Mock Supabase client
jest.mock('@/lib/supabase', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn(() => ({
      insert: jest.fn(() => ({ error: null })),
      update: jest.fn(() => ({ error: null })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({ error: null, data: [] })),
        is: jest.fn(() => ({ error: null, data: [] })),
      })),
    })),
  })),
}));

describe('Lemon Squeezy Webhook', () => {
  const mockWebhookSecret = 'test-webhook-secret-12345';
  const originalEnv = process.env;

  beforeAll(() => {
    // Set environment variable before importing the module
    process.env.LEMONSQUEEZY_WEBHOOK_SECRET = mockWebhookSecret;
  });

  afterAll(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Helper function to create a valid signature
  const createValidSignature = (body: string, secret: string): string => {
    const hmac = createHmac('sha256', secret);
    hmac.update(body);
    return hmac.digest('hex');
  };

  // Helper function to create a request with signature
  const createRequest = (body: any, signature?: string): NextRequest => {
    const bodyString = JSON.stringify(body);
    const headers = new Headers();

    if (signature !== undefined) {
      headers.set('X-Signature', signature);
    }

    // Create a mock request that properly implements the text() method
    const request = new NextRequest('http://localhost/api/webhooks/lemonsqueezy', {
      method: 'POST',
      headers,
      body: bodyString,
    });

    // Override the text method to return our body string
    request.text = async () => bodyString;

    return request;
  };

  describe('Signature Verification Tests', () => {
    test('accepts valid signature', async () => {
      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'test-user-123' },
        },
        data: {
          id: '12345',
          attributes: {
            status: 'paid',
            customer_id: 67890,
          },
        },
      };

      const bodyString = JSON.stringify(payload);
      const validSignature = createValidSignature(bodyString, mockWebhookSecret);
      const request = createRequest(payload, validSignature);

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
    });

    test('rejects invalid signature', async () => {
      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'test-user-123' },
        },
        data: {
          id: '12345',
          attributes: {},
        },
      };

      const request = createRequest(payload, 'invalid-signature');
      const response = await POST(request);

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toBe('Invalid signature'); // This is what our implementation returns
    });

    test('rejects missing signature', async () => {
      const payload = {
        meta: { event_name: 'order_created' },
        data: { id: '12345', attributes: {} },
      };

      const request = createRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toBe('Unauthorized');
    });

    test('rejects empty body', async () => {
      // For empty body, create a valid signature for empty string
      const emptyBodySignature = createValidSignature('', mockWebhookSecret);

      const request = new NextRequest('http://localhost/api/webhooks/lemonsqueezy', {
        method: 'POST',
        headers: new Headers({ 'X-Signature': emptyBodySignature }),
        body: '',
      });

      // Override the text method for empty body
      request.text = async () => '';

      const response = await POST(request);
      expect(response.status).toBe(500); // Should fail on JSON parsing
    });

    test('handles malformed signatures gracefully', async () => {
      const payload = { meta: { event_name: 'order_created' }, data: {} };

      // Test various malformed signatures
      const malformedSignatures = ['', '!@#$%^&*()', 'not-hex-encoded', 'zzzzzz', '12345'];

      for (const sig of malformedSignatures) {
        const request = createRequest(payload, sig);
        const response = await POST(request);
        expect(response.status).toBe(401);
      }
    });
  });

  describe('Event Processing Tests', () => {
    const createValidRequest = (payload: any) => {
      const bodyString = JSON.stringify(payload);
      const signature = createValidSignature(bodyString, mockWebhookSecret);
      return createRequest(payload, signature);
    };

    test('processes order_created event correctly', async () => {
      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'user-123' },
        },
        data: {
          id: 'order-123',
          attributes: {
            status: 'paid',
            customer_id: 456,
            identifier: 'order-identifier',
          },
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(200);

      // Verify database operations
      const supabase = createClient();
      expect(supabase.from).toHaveBeenCalledWith('subscription_events');
      expect(supabase.from).toHaveBeenCalledWith('user_credits');
    });

    test('processes subscription_created event', async () => {
      const payload = {
        meta: {
          event_name: 'subscription_created',
          custom_data: { user_id: 'user-456' },
        },
        data: {
          id: 'sub-123',
          attributes: {
            status: 'active',
            customer_id: 789,
            subscription_id: 'sub-123',
          },
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(200);
    });

    test('handles unknown event types gracefully', async () => {
      const payload = {
        meta: {
          event_name: 'unknown_event_type',
          custom_data: {},
        },
        data: {
          id: 'unknown-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      // Should still return 200 but log the unhandled event
      expect(response.status).toBe(200);
    });

    test('processes events with missing custom data', async () => {
      const payload = {
        meta: {
          event_name: 'order_created',
          // Missing custom_data
        },
        data: {
          id: 'order-789',
          attributes: {
            status: 'paid',
          },
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(200);
    });

    test('handles malformed event payloads', async () => {
      const malformedPayloads = [
        { meta: {} }, // Missing data
        { data: {} }, // Missing meta
        { meta: { event_name: 'test' } }, // Missing data
        {}, // Empty payload
      ];

      for (const payload of malformedPayloads) {
        const bodyString = JSON.stringify(payload);
        const signature = createValidSignature(bodyString, mockWebhookSecret);
        const headers = new Headers({ 'X-Signature': signature });

        const request = new NextRequest('http://localhost/api/webhooks/lemonsqueezy', {
          method: 'POST',
          headers,
          body: bodyString,
        });

        // Override the text method
        request.text = async () => bodyString;

        const response = await POST(request);
        expect(response.status).toBe(500);
      }
    });
  });

  describe('Database Update Tests', () => {
    const createValidRequest = (payload: any) => {
      const bodyString = JSON.stringify(payload);
      const signature = createValidSignature(bodyString, mockWebhookSecret);
      return createRequest(payload, signature);
    };

    test('updates user_credits for new Pro user', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockEq = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ eq: mockEq }),
            };
          }
          return {
            insert: jest.fn(() => ({ error: null })),
          };
        }),
      });

      const payload = {
        meta: {
          event_name: 'subscription_created',
          custom_data: { user_id: 'upgrade-user-123' },
        },
        data: {
          id: 'sub-456',
          attributes: {
            subscription_id: 'sub-456',
            customer_id: 12345,
          },
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          subscription_tier: 'pro',
          daily_limit: 100,
          subscription_status: 'active',
          subscription_id: 'sub-456',
          customer_id: '12345',
        })
      );
      expect(mockEq).toHaveBeenCalledWith('user_id', 'upgrade-user-123');
    });

    test('handles existing Pro user gracefully', async () => {
      const payload = {
        meta: {
          event_name: 'subscription_payment_success',
          custom_data: { user_id: 'existing-pro-user' },
        },
        data: {
          id: 'payment-123',
          attributes: {
            subscription_id: 'sub-existing',
          },
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      // Should still process successfully
      expect(response.status).toBe(200);
    });

    test('logs events to subscription_events table', async () => {
      const mockInsert = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'subscription_events') {
            return { insert: mockInsert };
          }
          return {
            update: jest.fn(() => ({
              eq: jest.fn(() => ({ error: null })),
            })),
          };
        }),
      });

      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'log-test-user' },
        },
        data: {
          id: 'order-log-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      await POST(request);

      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'order_created',
          event_data: payload,
        })
      );
    });

    test('handles database connection failures', async () => {
      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn(() => ({
          insert: jest.fn(() => ({ error: new Error('Database connection failed') })),
          update: jest.fn(() => ({ error: new Error('Database connection failed') })),
        })),
      });

      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'error-test-user' },
        },
        data: {
          id: 'order-error-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      // Should handle error gracefully
      expect(response.status).toBe(500);
    });
  });

  describe('User Identification Tests', () => {
    const createValidRequest = (payload: any) => {
      const bodyString = JSON.stringify(payload);
      const signature = createValidSignature(bodyString, mockWebhookSecret);
      return createRequest(payload, signature);
    };

    test('identifies user from custom_data.user_id', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockEq = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ eq: mockEq }),
            };
          }
          return { insert: jest.fn(() => ({ error: null })) };
        }),
      });

      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'identified-user-123' },
        },
        data: {
          id: 'order-id-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      await POST(request);

      expect(mockEq).toHaveBeenCalledWith('user_id', 'identified-user-123');
    });

    test('handles single-user mode (user_id = null)', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockIs = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ is: mockIs }),
            };
          }
          return { insert: jest.fn(() => ({ error: null })) };
        }),
      });

      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: { user_id: 'single-user' },
        },
        data: {
          id: 'order-single-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      await POST(request);

      expect(mockIs).toHaveBeenCalledWith('user_id', null);
    });

    test('handles missing user_id in custom data', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockIs = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ is: mockIs }),
            };
          }
          return { insert: jest.fn(() => ({ error: null })) };
        }),
      });

      const payload = {
        meta: {
          event_name: 'order_created',
          custom_data: {}, // Missing user_id
        },
        data: {
          id: 'order-no-user-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(mockIs).toHaveBeenCalledWith('user_id', null);
    });

    test('handles invalid user_id formats', async () => {
      const invalidUserIds = [
        { user_id: '' },
        { user_id: null },
        { user_id: undefined },
        { user_id: 123 }, // Number instead of string
        { user_id: {} }, // Object
        { user_id: [] }, // Array
      ];

      for (const customData of invalidUserIds) {
        const payload = {
          meta: {
            event_name: 'order_created',
            custom_data,
          },
          data: {
            id: 'order-invalid-user',
            attributes: {},
          },
        };

        const request = createValidRequest(payload);
        const response = await POST(request);

        // Should handle gracefully
        expect(response.status).toBe(200);
      }
    });
  });

  describe('Subscription Lifecycle Tests', () => {
    const createValidRequest = (payload: any) => {
      const bodyString = JSON.stringify(payload);
      const signature = createValidSignature(bodyString, mockWebhookSecret);
      return createRequest(payload, signature);
    };

    test('handles subscription cancellation', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockEq = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ eq: mockEq }),
            };
          }
          return { insert: jest.fn(() => ({ error: null })) };
        }),
      });

      const payload = {
        meta: {
          event_name: 'subscription_cancelled',
          custom_data: { user_id: 'cancel-user-123' },
        },
        data: {
          id: 'sub-cancel-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      await POST(request);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          subscription_tier: 'free',
          daily_limit: 10,
          subscription_status: 'cancelled',
        })
      );
    });

    test('handles subscription expiration', async () => {
      const mockUpdate = jest.fn(() => ({ error: null }));
      const mockEq = jest.fn(() => ({ error: null }));

      (createClient as jest.Mock).mockReturnValue({
        from: jest.fn((table: string) => {
          if (table === 'user_credits') {
            return {
              update: mockUpdate.mockReturnValue({ eq: mockEq }),
            };
          }
          return { insert: jest.fn(() => ({ error: null })) };
        }),
      });

      const payload = {
        meta: {
          event_name: 'subscription_expired',
          custom_data: { user_id: 'expire-user-123' },
        },
        data: {
          id: 'sub-expire-123',
          attributes: {},
        },
      };

      const request = createValidRequest(payload);
      await POST(request);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          subscription_tier: 'free',
          daily_limit: 10,
          subscription_status: 'cancelled',
        })
      );
    });
  });
});

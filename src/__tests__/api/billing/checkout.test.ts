import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';

// Mock dependencies
jest.mock('@supabase/supabase-js', () => {
  const mockSingle = jest.fn(() => ({ data: null, error: null }));
  const mockIs = jest.fn(() => ({ single: mockSingle }));
  const mockSelect = jest.fn(() => ({ is: mockIs }));
  const mockFrom = jest.fn(() => ({ select: mockSelect }));
  
  return {
    createClient: jest.fn(() => ({
      from: mockFrom
    })),
    __mockFrom: mockFrom,
    __mockSelect: mockSelect,
    __mockIs: mockIs,
    __mockSingle: mockSingle
  };
});

// Import after mocks are set up
import { POST } from '@/app/api/billing/checkout/route';

jest.mock('@/lib/lemonsqueezy-config', () => ({
  getLemonSqueezyConfig: jest.fn(() => ({
    apiUrl: 'https://api.lemonsqueezy.com/v1',
    apiKey: 'test-api-key',
    storeId: 'test-store-id',
    variantId: 'test-variant-id',
    isTestMode: true
  }))
}));

// Mock fetch
global.fetch = jest.fn();

describe('Checkout Creation', () => {
  const originalEnv = process.env;
  let mockSingle: jest.Mock;
  
  beforeAll(() => {
    // Get the mocks from the module
    const supabaseMocks = jest.requireMock('@supabase/supabase-js');
    mockSingle = supabaseMocks.__mockSingle;
  });
  
  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NODE_ENV: 'test'
    };
    
    // Reset mock to return null by default
    mockSingle.mockReturnValue({ data: null, error: null });
  });
  
  afterEach(() => {
    process.env = originalEnv;
  });

  test('creates LS checkout with correct format', async () => {
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-123',
        attributes: {
          url: 'https://test-store.lemonsqueezy.com/checkout/abc123'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBe(mockCheckoutResponse.data.attributes.url);
    
    // Verify the API was called correctly
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.lemonsqueezy.com/v1/checkouts',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          Authorization: 'Bearer test-api-key'
        }
      })
    );
    
    // Verify the request body
    const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    
    expect(requestBody).toEqual({
      data: {
        type: 'checkouts',
        attributes: {
          product_options: {
            redirect_url: 'http://localhost:3000/billing/success'
          },
          checkout_data: {
            custom: {
              user_id: 'single-user',
              app_environment: 'test'
            }
          },
          test_mode: true
        },
        relationships: {
          store: {
            data: {
              type: 'stores',
              id: 'test-store-id'
            }
          },
          variant: {
            data: {
              type: 'variants',
              id: 'test-variant-id'
            }
          }
        }
      }
    });
  });

  test('includes user_id in custom data', async () => {
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-456',
        attributes: {
          url: 'https://test-store.lemonsqueezy.com/checkout/def456'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    await POST(request);
    
    const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    
    // Verify custom data includes user_id
    expect(requestBody.data.attributes.checkout_data.custom).toEqual({
      user_id: 'single-user',
      app_environment: 'test'
    });
  });

  test('sets proper redirect URL', async () => {
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-789',
        attributes: {
          url: 'https://test-store.lemonsqueezy.com/checkout/ghi789'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    // Test with different environment URLs
    process.env.NEXTAUTH_URL = 'https://production.example.com';
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    await POST(request);
    
    const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    
    expect(requestBody.data.attributes.product_options.redirect_url).toBe(
      'https://production.example.com/billing/success'
    );
  });

  test('handles LS API failures gracefully', async () => {
    const errorResponse = {
      errors: [{
        status: '400',
        title: 'Bad Request',
        detail: 'Invalid variant ID'
      }]
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => JSON.stringify(errorResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(400);
    expect(data.error).toBe('Failed to create checkout session');
  });

  test('prevents duplicate checkouts for Pro users', async () => {
    // Mock existing Pro user
    mockSingle.mockReturnValueOnce({
      data: {
        subscription_tier: 'pro',
        subscription_status: 'active'
      },
      error: null
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(400);
    expect(data.error).toBe('User already has an active subscription');
    
    // Verify no API call was made
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('handles network errors', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal server error');
  });

  test('handles non-JSON error responses', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error'
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(500);
    expect(data.error).toBe('Failed to create checkout session');
  });

  test('uses correct LS API endpoint and headers', async () => {
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-endpoint-test',
        attributes: {
          url: 'https://test.lemonsqueezy.com/checkout'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    await POST(request);
    
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.lemonsqueezy.com/v1/checkouts',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          Authorization: 'Bearer test-api-key'
        }
      })
    );
  });

  test('respects test mode configuration', async () => {
    // Test with production mode
    (getLemonSqueezyConfig as jest.Mock).mockReturnValueOnce({
      apiUrl: 'https://api.lemonsqueezy.com/v1',
      apiKey: 'live-api-key',
      storeId: 'live-store-id',
      variantId: 'live-variant-id',
      isTestMode: false
    });
    
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-live',
        attributes: {
          url: 'https://store.lemonsqueezy.com/checkout/live'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    await POST(request);
    
    const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    
    expect(requestBody.data.attributes.test_mode).toBe(false);
  });

  test('handles database errors when checking existing subscription', async () => {
    // Mock database error
    mockSingle.mockReturnValueOnce({
      data: null,
      error: new Error('Database connection failed')
    });
    
    const mockCheckoutResponse = {
      data: {
        id: 'checkout-db-error',
        attributes: {
          url: 'https://test.lemonsqueezy.com/checkout/db-error'
        }
      }
    };
    
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockCheckoutResponse)
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    
    // Should continue with checkout creation even if DB check fails
    expect(response.status).toBe(200);
    expect(global.fetch).toHaveBeenCalled();
  });

  test('validates environment configuration', async () => {
    // Test with missing config
    (getLemonSqueezyConfig as jest.Mock).mockImplementationOnce(() => {
      throw new Error('Missing LEMONSQUEEZY_API_KEY');
    });
    
    const request = new NextRequest('http://localhost/api/billing/checkout', {
      method: 'POST'
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal server error');
  });
});
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { CheckoutSessionResponse } from '@/types';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function POST(request: NextRequest) {
  console.log('=== BILLING CHECKOUT DEBUG START ===');
  console.log('Environment:', process.env.NODE_ENV);
  console.log(
    'Database URL hash:',
    process.env.NEXT_PUBLIC_SUPABASE_URL
      ? require('crypto')
          .createHash('sha256')
          .update(process.env.NEXT_PUBLIC_SUPABASE_URL)
          .digest('hex')
          .substring(0, 8)
      : 'NOT SET'
  );
  console.log('NEXTAUTH_URL:', process.env.NEXTAUTH_URL);
  console.log('Request URL:', request.url);
  console.log('Timestamp:', new Date().toISOString());

  try {
    // Get the actual user session
    const session = await getServerSession(authOptions);
    console.log('Session exists:', !!session);
    console.log('Session user:', session?.user?.email || 'NO EMAIL');
    console.log('Session tenant_id:', session?.user?.tenant_id || 'NO TENANT_ID');

    if (!session?.user?.tenant_id) {
      console.log('❌ Authentication failed - no session or tenant_id');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.tenant_id;

    // Check if user already has a subscription
    const { data: userCredit } = await supabase
      .from('user_credits')
      .select('subscription_tier, subscription_status')
      .eq('user_id', userId)
      .single();

    if (
      userCredit &&
      userCredit.subscription_tier === 'pro' &&
      userCredit.subscription_status === 'active'
    ) {
      return NextResponse.json(
        {
          error: 'User already has an active subscription',
        },
        { status: 400 }
      );
    }

    const config = getLemonSqueezyConfig();

    // Create checkout using LemonSqueezy API v1
    // Redirect to billing success page after payment
    const baseRedirectUrl = `${process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/billing/success`;

    const checkoutData = {
      data: {
        type: 'checkouts',
        attributes: {
          product_options: {
            redirect_url: baseRedirectUrl,
          },
          checkout_data: {
            custom: {
              user_id: userId, // Pass user_id for webhook identification
              app_environment: process.env.NODE_ENV,
            },
          },
          test_mode: config.isTestMode,
        },
        relationships: {
          store: {
            data: {
              type: 'stores',
              id: config.storeId,
            },
          },
          variant: {
            data: {
              type: 'variants',
              id: config.variantId,
            },
          },
        },
      },
    };

    // Comprehensive API request logging
    console.log('=== LEMONSQUEEZY API CALL DEBUG ===');
    console.log('Environment:', process.env.NODE_ENV);
    console.log('API URL:', `${config.apiUrl}/checkouts`);
    console.log(
      'API Key Preview:',
      config.apiKey
        ? `${config.apiKey.substring(0, 8)}****${config.apiKey.substring(config.apiKey.length - 4)}`
        : 'NOT SET'
    );
    console.log('Store ID:', config.storeId);
    console.log('Product ID:', config.productId);
    console.log('Variant ID:', config.variantId);
    console.log('Test Mode:', config.isTestMode);
    console.log('User ID:', userId);
    console.log('Session Email:', session.user.email);
    console.log('Redirect URL:', baseRedirectUrl);
    console.log('Custom Data:', checkoutData.data.attributes.checkout_data?.custom || {});
    console.log('Request Headers:', {
      Accept: 'application/vnd.api+json',
      'Content-Type': 'application/vnd.api+json',
      Authorization: `Bearer ${config.apiKey ? config.apiKey.substring(0, 4) : ''}****`,
    });
    console.log('Request Payload:', JSON.stringify(checkoutData, null, 2));

    const response = await fetch(`${config.apiUrl}/checkouts`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(checkoutData),
    });

    // Log response details BEFORE reading body
    console.log('=== LEMONSQUEEZY RESPONSE ===');
    console.log('Status:', response.status);
    console.log('Status Text:', response.statusText);
    console.log('Headers:', Object.fromEntries(response.headers.entries()));

    // Get response body as text first
    const responseText = await response.text();
    console.log('Raw Response Body:', responseText);
    console.log('Response Body Length:', responseText.length);

    if (!response.ok) {
      console.log('=== API ERROR DETAILS ===');
      console.log('Error Status:', response.status);
      console.log('Error Body:', responseText);

      // Try to parse error details
      try {
        const errorData = JSON.parse(responseText);
        console.log('Parsed Error:', JSON.stringify(errorData, null, 2));
        console.log('Error Type:', errorData.errors?.[0]?.title || 'Unknown');
        console.log('Error Detail:', errorData.errors?.[0]?.detail || 'No detail');
        console.log('Error Source:', errorData.errors?.[0]?.source || 'No source');
        console.log('Error Code:', errorData.errors?.[0]?.code || 'No code');
        console.log('All Errors:', errorData.errors || []);
      } catch (parseError) {
        console.log(
          'JSON Parse Error:',
          parseError instanceof Error ? parseError.message : 'Unknown parse error'
        );
        console.log('Response is not valid JSON');
      }

      return NextResponse.json(
        { error: 'Failed to create checkout session', details: responseText },
        { status: response.status }
      );
    }

    const result = JSON.parse(responseText);
    const checkoutUrl = result.data.attributes.url;

    console.log('Checkout created successfully:', {
      checkoutUrl,
      userId: userId || 'single-user',
    });

    // Return checkout URL - webhooks will handle payment confirmation
    const checkoutResponse: CheckoutSessionResponse = {
      checkoutUrl: checkoutUrl,
    };

    return NextResponse.json(checkoutResponse);
  } catch (error) {
    console.log('=== BILLING CHECKOUT ERROR ===');
    console.log('Error type:', error instanceof Error ? error.constructor.name : typeof error);
    console.log('Error message:', error instanceof Error ? error.message : String(error));
    console.log('Error stack:', error instanceof Error ? error.stack : 'No stack trace');

    // Check for specific error types
    if (error instanceof TypeError && error.message.includes('fetch')) {
      console.log('Network/Fetch error detected');
      console.log('Possible causes: Network timeout, DNS resolution, firewall');
    }

    console.log('Context:', {
      environment: process.env.NODE_ENV,
      hasApiKey: !!process.env.LEMONSQUEEZY_API_KEY,
      hasStoreId: !!process.env.LEMONSQUEEZY_STORE_ID,
      hasVariantId: !!process.env.LEMONSQUEEZY_VARIANT_ID,
    });

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

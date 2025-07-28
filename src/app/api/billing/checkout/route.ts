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
  try {
    // Debug logging for staging authentication issues
    console.log('🔍 BILLING CHECKOUT DEBUG START');
    console.log('Environment:', process.env.NODE_ENV);
    console.log('NEXTAUTH_URL:', process.env.NEXTAUTH_URL);
    console.log('Request URL:', request.url);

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

    console.log('Creating LemonSqueezy checkout for billing page:', {
      storeId: config.storeId,
      variantId: config.variantId,
      redirectUrl: baseRedirectUrl,
      testMode: config.isTestMode,
      environment: process.env.NODE_ENV,
      userId: userId || 'single-user',
    });

    const response = await fetch(`${config.apiUrl}/checkouts`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(checkoutData),
    });

    const responseText = await response.text();
    console.log('LemonSqueezy response status:', response.status);

    if (!response.ok) {
      console.error('LemonSqueezy API error:', responseText);

      // Try to parse error details
      try {
        const errorData = JSON.parse(responseText);
        console.error('Error details:', errorData);
      } catch {
        // Response wasn't JSON
      }

      return NextResponse.json(
        { error: 'Failed to create checkout session' },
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
    console.error('Error in checkout endpoint:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

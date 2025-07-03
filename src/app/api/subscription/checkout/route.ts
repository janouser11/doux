import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

export async function POST(req: NextRequest) {
  try {
    // Verify user is authenticated
    const session = await getSessionFromCookie();
    if (!session || !session.authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get return URL from request
    const { returnUrl } = await req.json();
    if (!returnUrl) {
      return NextResponse.json({ error: 'Return URL is required' }, { status: 400 });
    }

    // Create checkout using LemonSqueezy API v1
    const checkoutData = {
      data: {
        type: 'checkouts',
        attributes: {
          product_options: {
            redirect_url: returnUrl,
          },
          test_mode: true,
        },
        relationships: {
          store: {
            data: {
              type: 'stores',
              id: process.env.LEMONSQUEEZY_STORE_ID!,
            },
          },
          variant: {
            data: {
              type: 'variants',
              id: process.env.LEMONSQUEEZY_VARIANT_ID!,
            },
          },
        },
      },
    };

    console.log('Creating LemonSqueezy checkout:', {
      storeId: process.env.LEMONSQUEEZY_STORE_ID,
      variantId: process.env.LEMONSQUEEZY_VARIANT_ID,
      redirectUrl: returnUrl,
    });

    const response = await fetch(`${LEMONSQUEEZY_API_URL}/checkouts`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
        Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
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

    console.log('Checkout created successfully:', checkoutUrl);

    return NextResponse.json({
      checkoutUrl,
      checkoutId: result.data.id,
    });
  } catch (error) {
    console.error('Checkout creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

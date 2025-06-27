import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

interface CheckoutData {
  data: {
    type: 'checkouts';
    attributes: {
      checkout_data: {
        email?: string;
        name?: string;
        custom?: Record<string, any>;
      };
      checkout_options: {
        embed?: boolean;
        media?: boolean;
        logo?: boolean;
        desc?: boolean;
        discount?: boolean;
        dark?: boolean;
        subscription_preview?: boolean;
        button_color?: string;
      };
      product_options: {
        enabled_variants?: number[];
        redirect_url?: string;
        receipt_button_text?: string;
        receipt_thank_you_note?: string;
        receipt_link_url?: string;
      };
      preview?: boolean;
      test_mode?: boolean;
    };
    relationships: {
      store: {
        data: {
          type: 'stores';
          id: string;
        };
      };
      variant: {
        data: {
          type: 'variants';
          id: string;
        };
      };
    };
  };
}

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

    // Prepare checkout data
    const checkoutData: CheckoutData = {
      data: {
        type: 'checkouts',
        attributes: {
          checkout_data: {
            // In multi-tenant mode, you'd include user email and name here
            custom: {
              user_id: session.userId || 'single-user',
            },
          },
          checkout_options: {
            embed: false,
            media: false,
            logo: true,
            desc: true,
            discount: true,
            dark: false,
            subscription_preview: true,
            button_color: '#3B82F6', // Blue color
          },
          product_options: {
            enabled_variants: [parseInt(process.env.LEMONSQUEEZY_VARIANT_ID!)],
            redirect_url: returnUrl,
            receipt_button_text: 'Return to Doux',
            receipt_thank_you_note:
              'Thank you for upgrading to Doux Pro! You now have access to 100 daily AI operations.',
            receipt_link_url: returnUrl,
          },
          preview: false,
          test_mode: process.env.NODE_ENV === 'development',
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

    // Create checkout session with LemonSqueezy
    const response = await fetch(`${LEMONSQUEEZY_API_URL}/checkouts`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
        Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
      body: JSON.stringify(checkoutData),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('LemonSqueezy API error:', error);
      return NextResponse.json(
        { error: 'Failed to create checkout session' },
        { status: response.status }
      );
    }

    const result = await response.json();
    const checkoutUrl = result.data.attributes.url;

    return NextResponse.json({
      checkoutUrl,
      checkoutId: result.data.id,
    });
  } catch (error) {
    console.error('Checkout creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

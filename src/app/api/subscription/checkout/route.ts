import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export async function POST(req: NextRequest) {
  try {
    // Verify user is authenticated using NextAuth
    const session = await getServerSession(authOptions);
    const authenticatedSession = requireAuthentication(session);
    
    const userId = authenticatedSession.user.id;
    const userEmail = authenticatedSession.user.email;

    // Get return URL from request
    const { returnUrl } = await req.json();
    if (!returnUrl) {
      return NextResponse.json({ error: 'Return URL is required' }, { status: 400 });
    }

    const config = getLemonSqueezyConfig();
    
    // Create checkout using LemonSqueezy API v1
    // Include {order_id} placeholder in redirect URL for order verification
    const redirectUrlWithOrderId = returnUrl.includes('?') 
      ? `${returnUrl}&order_id={order_id}`
      : `${returnUrl}?order_id={order_id}`;
    
    const checkoutData = {
      data: {
        type: 'checkouts',
        attributes: {
          product_options: {
            redirect_url: redirectUrlWithOrderId,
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

    console.log('Creating LemonSqueezy checkout:', {
      storeId: config.storeId,
      variantId: config.variantId,
      redirectUrl: returnUrl,
      testMode: config.isTestMode,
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

    const checkoutId = result.data.id;
    console.log('[subscription-checkout] ===== CHECKOUT CREATION DEBUG =====');
    console.log('[subscription-checkout] Checkout created successfully:', {
      checkoutUrl,
      checkoutId,
      userId,
      userEmail
    });

    // Debug: Log exact data being stored
    const storageData = {
      user_id: userId,
      checkout_id: checkoutId,
      checkout_created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    console.log('[subscription-checkout] Attempting to store checkout_id in database:');
    console.log('[subscription-checkout] Storage data:', JSON.stringify(storageData, null, 2));
    console.log('[subscription-checkout] Table: user_credits');
    console.log('[subscription-checkout] Conflict resolution: upsert on user_id');

    // Store the checkout ID in the database for later verification
    const { data: upsertResult, error: upsertError } = await supabase
      .from('user_credits')
      .upsert(storageData, {
        onConflict: 'user_id'
      })
      .select();

    if (upsertError) {
      console.error('[subscription-checkout] ❌ FAILED to store checkout_id:', upsertError);
      console.error('[subscription-checkout] Error details:', {
        code: upsertError.code,
        message: upsertError.message,
        details: upsertError.details,
        hint: upsertError.hint
      });
    } else {
      console.log('[subscription-checkout] ✅ SUCCESS: Checkout_id stored in database');
      console.log('[subscription-checkout] Upsert result:', JSON.stringify(upsertResult, null, 2));
    }

    // Verify storage by immediately reading it back
    const { data: verifyData, error: verifyError } = await supabase
      .from('user_credits')
      .select('user_id, checkout_id, checkout_created_at')
      .eq('user_id', userId)
      .single();

    if (verifyError) {
      console.error('[subscription-checkout] ❌ Verification read failed:', verifyError);
    } else {
      console.log('[subscription-checkout] ✅ Verification: Data successfully stored and readable');
      console.log('[subscription-checkout] Stored data:', JSON.stringify(verifyData, null, 2));
    }

    console.log('[subscription-checkout] ===== END CHECKOUT CREATION DEBUG =====');

    return NextResponse.json({
      checkoutUrl,
      checkoutId,
    });
  } catch (error) {
    console.error('Checkout creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

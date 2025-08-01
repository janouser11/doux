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
  console.log('=== CHECKOUT DEBUG START ===');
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
  console.log('Timestamp:', new Date().toISOString());

  try {
    // Verify user is authenticated using NextAuth
    const session = await getServerSession(authOptions);
    console.log('Session exists:', !!session);
    console.log('User session:', {
      userId: session?.user?.id,
      email: session?.user?.email,
      tenant_id: session?.user?.tenant_id,
    });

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
    console.log('User Email:', userEmail);
    console.log('Return URL:', returnUrl);
    console.log('Redirect URL with Order ID:', redirectUrlWithOrderId);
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

    const checkoutId = result.data.id;
    console.log('[subscription-checkout] ===== CHECKOUT CREATION DEBUG =====');
    console.log('[subscription-checkout] Checkout created successfully:', {
      checkoutUrl,
      checkoutId,
      userId,
      userEmail,
    });

    // Debug: Log exact data being stored
    const storageData = {
      user_id: userId,
      checkout_id: checkoutId,
      checkout_created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    console.log('[subscription-checkout] Attempting to store checkout_id in database:');
    console.log('[subscription-checkout] Storage data:', JSON.stringify(storageData, null, 2));
    console.log('[subscription-checkout] Table: user_credits');
    console.log('[subscription-checkout] Conflict resolution: upsert on user_id');

    // Store the checkout ID in the database for later verification
    const { data: upsertResult, error: upsertError } = await supabase
      .from('user_credits')
      .upsert(storageData, {
        onConflict: 'user_id',
      })
      .select();

    if (upsertError) {
      console.error('[subscription-checkout] ❌ FAILED to store checkout_id:', upsertError);
      console.error('[subscription-checkout] Error details:', {
        code: upsertError.code,
        message: upsertError.message,
        details: upsertError.details,
        hint: upsertError.hint,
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
    console.log('=== CHECKOUT ERROR ===');
    console.log('Error type:', error instanceof Error ? error.constructor.name : typeof error);
    console.log('Error message:', error instanceof Error ? error.message : String(error));
    console.log('Error stack:', error instanceof Error ? error.stack : 'No stack trace');

    // Check for specific error types
    if (error instanceof TypeError && error.message.includes('fetch')) {
      console.log('Network/Fetch error detected');
      console.log('Possible causes: Network timeout, DNS resolution, firewall');
    }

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

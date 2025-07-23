import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig, isLemonSqueezyTestSubscription } from '@/lib/lemonsqueezy-config';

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
    // Get session from NextAuth
    const session = await getServerSession(authOptions);

    // Check authentication
    let authenticatedSession;
    try {
      authenticatedSession = requireAuthentication(session);
    } catch (error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = authenticatedSession.user.tenant_id;
    console.log('Direct cancellation for user:', userId);

    // Get user's subscription ID
    console.log('Fetching user credits for userId:', userId);
    const { data: userCredits, error: fetchError } = await supabase
      .from('user_credits')
      .select('subscription_id, subscription_status, subscription_expires_at, customer_id')
      .eq('user_id', userId)
      .single();

    console.log('User credits query result:', {
      hasData: !!userCredits,
      hasError: !!fetchError,
      errorCode: fetchError?.code,
      errorMessage: fetchError?.message,
      data: userCredits
        ? {
            subscription_id: userCredits.subscription_id,
            subscription_status: userCredits.subscription_status,
            customer_id: userCredits.customer_id,
            expires_at: userCredits.subscription_expires_at,
          }
        : null,
    });

    if (fetchError || !userCredits) {
      console.error('No user credits found:', fetchError);
      return NextResponse.json({ error: 'No subscription found' }, { status: 404 });
    }

    if (!userCredits.subscription_id) {
      console.log('No subscription_id found for user - falling back to portal');
      return NextResponse.json(
        {
          error: 'No active subscription',
          message: 'You can manage your subscription at Lemon Squeezy',
          portalUrl: 'https://app.lemonsqueezy.com/my-orders',
        },
        { status: 400 }
      );
    }

    if (
      userCredits.subscription_status === 'cancelled' ||
      userCredits.subscription_status === 'expired'
    ) {
      return NextResponse.json(
        {
          error: 'Subscription already cancelled',
          status: userCredits.subscription_status,
          expiresAt: userCredits.subscription_expires_at,
        },
        { status: 400 }
      );
    }

    const config = getLemonSqueezyConfig();
    const isTestSubscription = isLemonSqueezyTestSubscription(userCredits.subscription_id);

    console.log('=== CANCEL SUBSCRIPTION DEBUG ===');
    console.log('Attempting to cancel subscription:', userCredits.subscription_id);
    console.log('API Key exists:', !!config.apiKey);
    console.log(
      'API Key preview:',
      config.apiKey ? config.apiKey.substring(0, 20) + '...' : 'not set'
    );
    console.log('Environment:', process.env.NODE_ENV);
    console.log('Test mode:', config.isTestMode);
    console.log('Is Test Subscription:', isTestSubscription);

    // According to Lemon Squeezy docs, to cancel a subscription we need to PATCH with cancelled: true
    const cancelUrl = `${config.apiUrl}/subscriptions/${userCredits.subscription_id}`;
    console.log('Cancel URL:', cancelUrl);

    const requestBody = {
      data: {
        type: 'subscriptions',
        id: userCredits.subscription_id,
        attributes: {
          cancelled: true,
        },
      },
    };

    console.log('Request body:', JSON.stringify(requestBody, null, 2));

    const response = await fetch(cancelUrl, {
      method: 'PATCH',
      headers: {
        Accept: 'application/vnd.api+json',
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/vnd.api+json',
      },
      body: JSON.stringify(requestBody),
    });

    console.log('LemonSqueezy response status:', response.status);
    console.log('Response headers:', Object.fromEntries(response.headers.entries()));

    // Get response text for debugging
    const responseText = await response.text();
    console.log('Raw response:', responseText.substring(0, 1000)); // First 1000 chars

    // CRITICAL: Only proceed with database update if Lemon Squeezy API actually succeeded
    if (!response.ok) {
      console.error('LemonSqueezy cancellation failed:', {
        status: response.status,
        statusText: response.statusText,
        error: responseText.substring(0, 500), // Limit error text for logging
      });

      // Log detailed error info for debugging
      console.error('=== API FAILURE DETAILS ===');
      console.error('HTTP Status:', response.status);
      console.error('Response Headers:', Object.fromEntries(response.headers.entries()));
      console.error('Response Body:', responseText.substring(0, 1000));
      console.error('Request URL:', cancelUrl);
      console.error('Request Method: PATCH');
      console.error('API Key Used:', process.env.LEMONSQUEEZY_API_KEY ? 'Yes' : 'No');

      // DO NOT UPDATE DATABASE ON API FAILURE
      // If it's a 404, the subscription might not exist at Lemon Squeezy
      if (response.status === 404) {
        console.log('Subscription not found at Lemon Squeezy - DO NOT update local database');

        // Check if this might be an API key issue based on subscription ID
        if (isTestSubscription) {
          console.log(
            '404 on test subscription cancellation - ensure you are using a test API key'
          );

          return NextResponse.json(
            {
              error: 'Test subscription not found',
              message:
                'Cannot cancel - test subscription not found. Ensure you are using a test API key from Lemon Squeezy test mode.',
              subscriptionType: 'test',
              recommendations: [
                'Verify you are using a TEST API key from Lemon Squeezy test mode',
                'Check if this subscription exists in your test dashboard',
                'Use the Sync Status button to clear invalid subscriptions',
              ],
            },
            { status: 404 }
          );
        }

        return NextResponse.json(
          {
            error: 'Subscription not found at payment provider',
            message:
              'This subscription does not exist at Lemon Squeezy. Please use the sync button to update your subscription status.',
            portalUrl: 'https://app.lemonsqueezy.com/my-orders',
            subscriptionId: userCredits.subscription_id,
          },
          { status: 404 }
        );
      }

      // Handle authentication errors
      if (response.status === 401 || response.status === 403) {
        console.error('Authentication error with Lemon Squeezy API');
        return NextResponse.json(
          {
            error: 'Authentication failed',
            message: 'Unable to authenticate with payment provider. Please contact support.',
            details:
              process.env.NODE_ENV === 'development' ? 'Check LEMONSQUEEZY_API_KEY' : undefined,
          },
          { status: 401 }
        );
      }

      // Handle rate limiting
      if (response.status === 429) {
        console.error('Rate limited by Lemon Squeezy API');
        return NextResponse.json(
          {
            error: 'Rate limited',
            message: 'Too many requests. Please try again later.',
          },
          { status: 429 }
        );
      }

      // For any other error, DO NOT update database
      return NextResponse.json(
        {
          error: 'Failed to cancel subscription',
          message:
            'Unable to cancel subscription at this time. Please try again or use Lemon Squeezy portal.',
          portalUrl: 'https://app.lemonsqueezy.com/my-orders',
          details:
            process.env.NODE_ENV === 'development'
              ? {
                  status: response.status,
                  error: responseText.substring(0, 500),
                }
              : undefined,
        },
        { status: response.status || 500 }
      );
    }

    // Parse the response to get the updated subscription data
    let updatedSubscription;
    try {
      const responseData = responseText ? JSON.parse(responseText) : null;
      updatedSubscription = responseData?.data;
      console.log('Successfully parsed cancellation response:', updatedSubscription);

      // Validate the response indicates successful cancellation
      if (!updatedSubscription || !updatedSubscription.attributes) {
        throw new Error('Invalid response structure from Lemon Squeezy');
      }

      // Check if the subscription is actually marked as cancelled in the response
      const isCancelled =
        updatedSubscription.attributes.status === 'cancelled' ||
        updatedSubscription.attributes.cancelled === true ||
        updatedSubscription.attributes.ends_at !== null;

      if (!isCancelled) {
        console.error(
          'Subscription not marked as cancelled in response:',
          updatedSubscription.attributes
        );
        throw new Error('Subscription cancellation not confirmed by Lemon Squeezy');
      }
    } catch (e) {
      console.error('Failed to parse or validate response:', e);
      return NextResponse.json(
        {
          error: 'Invalid response from payment provider',
          message:
            'Received unexpected response. Please verify cancellation status in Lemon Squeezy portal.',
          portalUrl: 'https://app.lemonsqueezy.com/my-orders',
          details:
            process.env.NODE_ENV === 'development'
              ? e instanceof Error
                ? e.message
                : String(e)
              : undefined,
        },
        { status: 502 }
      );
    }

    // ONLY update local database after confirming successful API response
    console.log('API call successful, updating local database...');
    const { error: updateError } = await supabase
      .from('user_credits')
      .update({
        subscription_status: 'cancelled',
        last_webhook_event: 'manual_cancellation',
        updated_at: new Date().toISOString(),
        // Update expires_at from the API response
        subscription_expires_at:
          updatedSubscription?.attributes?.ends_at || userCredits.subscription_expires_at,
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('Error updating local subscription status:', updateError);
      // Even if database update fails, the cancellation at Lemon Squeezy succeeded
      return NextResponse.json({
        success: true,
        message:
          'Subscription cancelled at payment provider, but local update failed. Please refresh.',
        endsAt: updatedSubscription?.attributes?.ends_at || userCredits.subscription_expires_at,
        status: 'cancelled',
        warning: 'Database update failed',
      });
    }

    console.log('Successfully cancelled subscription and updated local database');
    return NextResponse.json({
      success: true,
      message: 'Subscription cancelled successfully',
      endsAt: updatedSubscription?.attributes?.ends_at || userCredits.subscription_expires_at,
      status: 'cancelled',
    });
  } catch (error) {
    console.error('Subscription cancellation error:', error);
    return NextResponse.json(
      {
        error: 'Failed to cancel subscription',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

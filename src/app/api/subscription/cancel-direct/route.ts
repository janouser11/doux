import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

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

    console.log('Attempting to cancel subscription:', userCredits.subscription_id);
    console.log('API Key exists:', !!process.env.LEMONSQUEEZY_API_KEY);
    console.log(
      'API Key preview:',
      process.env.LEMONSQUEEZY_API_KEY
        ? process.env.LEMONSQUEEZY_API_KEY.substring(0, 20) + '...'
        : 'not set'
    );

    // Cancel subscription at LemonSqueezy
    const cancelUrl = `${LEMONSQUEEZY_API_URL}/subscriptions/${userCredits.subscription_id}`;
    console.log('Cancel URL:', cancelUrl);

    const response = await fetch(cancelUrl, {
      method: 'DELETE',
      headers: {
        Accept: 'application/vnd.api+json',
        Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
    });

    console.log('LemonSqueezy response status:', response.status);
    console.log('Response headers:', Object.fromEntries(response.headers.entries()));

    if (!response.ok) {
      const errorText = await response.text();
      console.error('LemonSqueezy cancellation failed:', {
        status: response.status,
        statusText: response.statusText,
        error: errorText.substring(0, 500), // Limit error text for logging
      });

      // If it's a 404, the subscription might not exist at Lemon Squeezy
      if (response.status === 404) {
        console.log('Subscription not found at Lemon Squeezy - falling back to portal');
        return NextResponse.json(
          {
            error: 'Subscription not found at payment provider',
            message: 'Please manage your subscription at Lemon Squeezy',
            portalUrl: 'https://app.lemonsqueezy.com/my-orders',
          },
          { status: 404 }
        );
      }

      // For any other error, provide fallback
      return NextResponse.json(
        {
          error: 'Failed to cancel subscription',
          message: 'Please use Lemon Squeezy portal to manage your subscription',
          portalUrl: 'https://app.lemonsqueezy.com/my-orders',
          details: process.env.NODE_ENV === 'development' ? errorText : undefined,
        },
        { status: 400 }
      );
    }

    // Parse the response to get the updated subscription data
    let updatedSubscription;
    try {
      const responseData = await response.json();
      updatedSubscription = responseData.data;
      console.log('Cancellation response:', updatedSubscription);
    } catch (e) {
      console.log('No response body from cancellation');
    }

    // Update local database immediately for better UX
    const { error: updateError } = await supabase
      .from('user_credits')
      .update({
        subscription_status: 'cancelled',
        last_webhook_event: 'manual_cancellation',
        updated_at: new Date().toISOString(),
        // Update expires_at if we got it from the response
        subscription_expires_at:
          updatedSubscription?.attributes?.ends_at || userCredits.subscription_expires_at,
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('Error updating local subscription status:', updateError);
    }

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

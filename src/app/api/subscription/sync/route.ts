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
    console.log('Syncing subscription for user:', userId);

    // Get user's subscription ID
    const { data: userCredits, error: fetchError } = await supabase
      .from('user_credits')
      .select('subscription_id, subscription_status, subscription_expires_at, customer_id')
      .eq('user_id', userId)
      .single();

    if (fetchError || !userCredits) {
      console.error('No user credits found:', fetchError);
      return NextResponse.json({ error: 'No user credits found' }, { status: 404 });
    }

    if (!userCredits.subscription_id) {
      console.log('No subscription_id found for user');
      return NextResponse.json(
        {
          success: true,
          message: 'No active subscription found. You can upgrade to Pro anytime!',
          localStatus: userCredits.subscription_status || 'none',
          remoteStatus: 'none',
          statusChanged: false,
          subscription: {
            id: null,
            status: 'none',
            cancelled: false,
            endsAt: null,
            renewsAt: null,
          },
          action: 'No subscription to sync. Ready to create a new subscription.',
        },
        { status: 200 }
      );
    }

    const config = getLemonSqueezyConfig();
    const isTestSubscription = isLemonSqueezyTestSubscription(userCredits.subscription_id);

    console.log('=== SYNC SUBSCRIPTION DEBUG ===');
    console.log('Subscription ID:', userCredits.subscription_id);
    console.log('Is Test Subscription (has "test" in ID):', isTestSubscription);
    console.log('Environment:', process.env.NODE_ENV);
    console.log('Config Test Mode:', config.isTestMode);
    console.log('API Key Exists:', !!config.apiKey);
    console.log(
      'API Key Preview:',
      config.apiKey ? `${config.apiKey.substring(0, 10)}...` : 'not set'
    );

    // Note about API key matching
    if (isTestSubscription) {
      console.log('ℹ️  This is a test subscription - make sure you are using a test API key');
    } else {
      console.log('ℹ️  This is a live subscription - make sure you are using a live API key');
    }

    // Fetch subscription details from Lemon Squeezy
    const fetchUrl = `${config.apiUrl}/subscriptions/${userCredits.subscription_id}`;
    console.log('Full API URL:', fetchUrl);
    console.log('Using Store ID:', config.storeId);
    console.log('================================');

    const response = await fetch(fetchUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.api+json',
        Authorization: `Bearer ${config.apiKey}`,
      },
    });

    console.log('LemonSqueezy response status:', response.status);
    const responseText = await response.text();
    console.log('Raw response:', responseText.substring(0, 1000));

    if (!response.ok) {
      console.error('Failed to fetch subscription from Lemon Squeezy:', {
        status: response.status,
        error: responseText.substring(0, 500),
      });

      // If subscription not found at Lemon Squeezy
      if (response.status === 404) {
        // Check if this might be an API key mismatch based on subscription ID
        if (isTestSubscription) {
          console.log(
            '404 on test subscription - ensure you are using a test API key from Lemon Squeezy test mode'
          );

          return NextResponse.json({
            success: false,
            message:
              'Test subscription not found. This could mean: 1) The subscription was deleted, 2) You need a test API key, or 3) Wrong store ID.',
            localStatus: userCredits.subscription_status,
            remoteStatus: 'not_found',
            subscriptionType: 'test',
            recommendations: [
              'Verify you are using a TEST API key from Lemon Squeezy test mode',
              'Check if this subscription still exists in your Lemon Squeezy test dashboard',
              'Ensure your store ID matches the test environment',
            ],
            action: 'Check Lemon Squeezy test mode dashboard and verify your API credentials.',
          });
        }

        // Update local database to reflect reality
        // Keep status as 'cancelled' for UI compatibility, but note it's not found
        const { error: updateError } = await supabase
          .from('user_credits')
          .update({
            subscription_status: 'cancelled',
            last_webhook_event: 'sync_not_found_at_provider',
            subscription_id: null, // Clear the invalid subscription ID
            customer_id: null, // Clear customer ID as well
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId);

        return NextResponse.json({
          success: true,
          message: 'Subscription not found at Lemon Squeezy. Your subscription has been cleared.',
          localStatus: userCredits.subscription_status,
          remoteStatus: 'not_found',
          statusChanged: true,
          subscription: {
            id: null,
            status: 'cancelled',
            cancelled: true,
            endsAt: null,
            renewsAt: null,
          },
          action: 'Subscription IDs cleared. You can create a new subscription anytime.',
        });
      }

      return NextResponse.json(
        {
          error: 'Failed to fetch subscription',
          message: 'Unable to sync with payment provider',
          details: process.env.NODE_ENV === 'development' ? responseText : undefined,
        },
        { status: response.status || 500 }
      );
    }

    // Parse the response
    let subscription;
    try {
      const responseData = JSON.parse(responseText);
      subscription = responseData?.data;
      console.log('Successfully fetched subscription:', subscription);
    } catch (e) {
      console.error('Failed to parse response:', e);
      return NextResponse.json(
        {
          error: 'Invalid response',
          message: 'Failed to parse subscription data',
        },
        { status: 502 }
      );
    }

    // Extract subscription status from Lemon Squeezy
    const attributes = subscription?.attributes || {};
    const remoteStatus = attributes.status;
    const remoteCancelled = attributes.cancelled;
    const remoteEndsAt = attributes.ends_at;
    const remoteRenewsAt = attributes.renews_at;

    // Determine the actual status
    let actualStatus = remoteStatus;
    if (remoteCancelled === true || remoteEndsAt !== null) {
      actualStatus = 'cancelled';
    }

    console.log('Subscription sync results:', {
      localStatus: userCredits.subscription_status,
      remoteStatus,
      remoteCancelled,
      remoteEndsAt,
      actualStatus,
    });

    // Update local database to match remote state
    const updateData: any = {
      subscription_status: actualStatus,
      last_webhook_event: 'manual_sync',
      updated_at: new Date().toISOString(),
    };

    // Update expires_at if provided
    if (remoteEndsAt) {
      updateData.subscription_expires_at = remoteEndsAt;
    } else if (remoteRenewsAt && actualStatus === 'active') {
      updateData.subscription_expires_at = remoteRenewsAt;
    }

    const { error: updateError } = await supabase
      .from('user_credits')
      .update(updateData)
      .eq('user_id', userId);

    if (updateError) {
      console.error('Error updating subscription status:', updateError);
      return NextResponse.json({
        success: false,
        message: 'Failed to update local database',
        error: updateError.message,
      });
    }

    const statusChanged = userCredits.subscription_status !== actualStatus;

    return NextResponse.json({
      success: true,
      message: statusChanged
        ? `Subscription status updated from "${userCredits.subscription_status}" to "${actualStatus}"`
        : 'Subscription status is already in sync',
      localStatus: userCredits.subscription_status,
      remoteStatus: actualStatus,
      statusChanged,
      subscription: {
        id: subscription.id,
        status: actualStatus,
        cancelled: remoteCancelled,
        endsAt: remoteEndsAt,
        renewsAt: remoteRenewsAt,
      },
    });
  } catch (error) {
    console.error('Subscription sync error:', error);
    return NextResponse.json(
      {
        error: 'Failed to sync subscription',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

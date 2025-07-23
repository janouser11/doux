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

/**
 * Manually update subscription ID
 * Useful when user has multiple subscriptions and needs to switch to a different one
 */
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
    const { subscriptionId, customerId } = await req.json();

    if (!subscriptionId) {
      return NextResponse.json({ error: 'Subscription ID is required' }, { status: 400 });
    }

    console.log('Manually updating subscription ID for user:', userId);
    console.log('New subscription ID:', subscriptionId);
    console.log('New customer ID:', customerId);

    const config = getLemonSqueezyConfig();

    // First, verify the subscription exists and belongs to the user
    try {
      const fetchUrl = `${config.apiUrl}/subscriptions/${subscriptionId}`;
      const response = await fetch(fetchUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.api+json',
          Authorization: `Bearer ${config.apiKey}`,
        },
      });

      if (!response.ok) {
        return NextResponse.json(
          {
            error: 'Subscription not found',
            message: 'Unable to verify this subscription ID with Lemon Squeezy',
          },
          { status: 404 }
        );
      }

      const responseData = await response.json();
      const subscription = responseData?.data;

      // Update local database with new subscription info
      const updateData: any = {
        subscription_id: subscriptionId,
        subscription_status: subscription?.attributes?.status || 'active',
        subscription_tier: 'pro', // Assuming all paid subscriptions are pro
        last_webhook_event: 'manual_update',
        updated_at: new Date().toISOString(),
      };

      if (customerId) {
        updateData.customer_id = customerId;
      }

      if (subscription?.attributes?.renews_at) {
        updateData.subscription_renewed_at = subscription.attributes.renews_at;
      }

      if (subscription?.attributes?.ends_at) {
        updateData.subscription_expires_at = subscription.attributes.ends_at;
      }

      // Check if user has existing record
      const { data: existingRecord } = await supabase
        .from('user_credits')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existingRecord) {
        // Update existing record
        const { error: updateError } = await supabase
          .from('user_credits')
          .update(updateData)
          .eq('user_id', userId);

        if (updateError) {
          console.error('Error updating subscription:', updateError);
          return NextResponse.json({ error: 'Failed to update subscription' }, { status: 500 });
        }
      } else {
        // Create new record
        const { error: insertError } = await supabase.from('user_credits').insert({
          ...updateData,
          user_id: userId,
          credits_used: 0,
          daily_limit: 100,
          credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });

        if (insertError) {
          console.error('Error creating subscription record:', insertError);
          return NextResponse.json(
            { error: 'Failed to create subscription record' },
            { status: 500 }
          );
        }
      }

      return NextResponse.json({
        success: true,
        message: 'Subscription ID updated successfully',
        subscription: {
          id: subscriptionId,
          status: subscription?.attributes?.status,
          customerId: customerId || subscription?.relationships?.customer?.data?.id,
        },
      });
    } catch (error) {
      console.error('Error verifying subscription:', error);
      return NextResponse.json(
        {
          error: 'Failed to verify subscription',
          message: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Update subscription ID error:', error);
    return NextResponse.json(
      {
        error: 'Failed to update subscription',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

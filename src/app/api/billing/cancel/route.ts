import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { lemonSqueezySetup, cancelSubscription } from '@lemonsqueezy/lemonsqueezy.js';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { createBillingError, handleBillingError } from '@/lib/billing-errors';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

// Initialize Lemon Squeezy SDK
lemonSqueezySetup({
  apiKey: process.env.LEMONSQUEEZY_API_KEY!,
  onError: (error) => console.error('Lemon Squeezy Error:', error),
});

export async function POST(request: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);

    // Check authentication
    if (!session || !session.user?.tenant_id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenantId = session.user.tenant_id;

    // Get user's subscription from subscriptions table
    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();

    if (error || !subscription) {
      return NextResponse.json(
        {
          error: 'No subscription found',
        },
        { status: 404 }
      );
    }

    // Verify user has an active subscription
    if (subscription.status !== 'active' || !subscription.lemon_squeezy_subscription_id) {
      console.log('No active subscription found:', {
        status: subscription.status,
        lemon_squeezy_subscription_id: subscription.lemon_squeezy_subscription_id,
      });
      return NextResponse.json(
        {
          error: 'No active subscription to cancel',
        },
        { status: 400 }
      );
    }

    console.log(
      'Attempting to cancel LemonSqueezy subscription:',
      subscription.lemon_squeezy_subscription_id
    );

    // Cancel subscription in Lemon Squeezy
    const result = await cancelSubscription(subscription.lemon_squeezy_subscription_id);

    console.log('LemonSqueezy cancellation result:', {
      statusCode: result.statusCode,
      error: result.error,
      subscriptionStatus: result.data?.data?.attributes?.status,
      cancelled: result.data?.data?.attributes?.cancelled,
      endsAt: result.data?.data?.attributes?.ends_at,
      fullAttributes: JSON.stringify(result.data?.data?.attributes),
    });

    if (result.error) {
      console.error('Failed to cancel subscription:', result.error);
      return NextResponse.json(
        {
          error: 'Failed to cancel subscription. Please try again or use the customer portal.',
        },
        { status: 500 }
      );
    }

    // Update database immediately (no webhook needed)
    // Keep Pro benefits until the subscription actually expires
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        status: 'cancelled',
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId);

    if (updateError) {
      console.error('Failed to update subscription status:', updateError);
      // Still return success since Lemon Squeezy cancellation worked
      // Status will be corrected on next billing status check
    }

    return NextResponse.json({
      success: true,
      message:
        'Subscription cancelled successfully. You retain access until the end of your billing period.',
    });
  } catch (error) {
    const { status, message, code } = handleBillingError(error);
    return NextResponse.json({ error: message, code }, { status });
  }
}

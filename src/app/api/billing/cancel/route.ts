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

    // Get user's subscription from user_credits table
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', tenantId)
      .single();

    if (error || !userCredit) {
      return NextResponse.json(
        {
          error: 'No subscription found',
        },
        { status: 404 }
      );
    }

    // Verify user has an active subscription
    if (userCredit.subscription_status !== 'active' || !userCredit.subscription_id) {
      return NextResponse.json(
        {
          error: 'No active subscription to cancel',
        },
        { status: 400 }
      );
    }

    // Cancel subscription in Lemon Squeezy
    const result = await cancelSubscription(userCredit.subscription_id);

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
      .from('user_credits')
      .update({
        subscription_status: 'cancelled',
        // Keep Pro tier and limits - will be downgraded by webhook when subscription expires
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', tenantId);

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

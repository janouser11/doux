import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { BillingStatusResponse, SubscriptionStatus } from '@/types';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { createBillingError, handleBillingError, BillingErrorCodes } from '@/lib/billing-errors';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function GET(request: NextRequest) {
  console.log('🔍 BILLING STATUS API - START');

  try {
    // Get the actual user session
    const session = await getServerSession(authOptions);
    if (!session?.user?.tenant_id) {
      console.log('No session or tenant_id found');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.tenant_id;

    // Fetch subscription status from subscriptions table
    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('tenant_id', userId)
      .single();

    console.log('Database query result:', {
      hasData: !!subscription,
      tier: subscription?.subscription_tier,
      status: subscription?.status,
      subId: subscription?.lemon_squeezy_subscription_id,
    });

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = no rows returned
      throw createBillingError('DATABASE_ERROR', error.message);
    }

    // If no subscription record exists, create one as free
    if (!subscription) {
      const { error: createError } = await supabase.from('subscriptions').insert({
        tenant_id: userId,
        subscription_tier: 'free',
        status: 'free',
        daily_limit: 10,
        credits_used: 0,
        credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });

      if (createError) {
        throw createBillingError('DATABASE_ERROR', createError.message);
      }

      // Return free status
      const response: BillingStatusResponse = {
        status: 'free',
        subscriptionId: null,
        customerPortalUrl: null,
        canCancel: false,
      };

      return NextResponse.json(response);
    }

    // Map status from subscriptions table
    let status: SubscriptionStatus = subscription.status || 'free';

    // Calculate remaining credits
    const creditsRemaining = Math.max(0, subscription.daily_limit - subscription.credits_used);

    // Build response
    const response: BillingStatusResponse = {
      status: status,
      subscriptionId: subscription.lemon_squeezy_subscription_id,
      customerPortalUrl: subscription.customer_portal_url || null,
      canCancel: status === 'active' && !!subscription.lemon_squeezy_subscription_id,
      creditsUsed: subscription.credits_used || 0,
      dailyLimit: subscription.daily_limit || 10,
      creditsRemaining: creditsRemaining,
      resetAt: subscription.credits_reset_at,
    };

    console.log('🔍 BILLING STATUS API - Response:', {
      status: response.status,
      limit: response.dailyLimit,
      canCancel: response.canCancel,
    });

    return NextResponse.json(response);
  } catch (error) {
    const { status, message, code } = handleBillingError(error);
    return NextResponse.json({ error: message, code }, { status });
  }
}

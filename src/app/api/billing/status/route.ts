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

    // Fetch subscription status from user_credits table
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', userId)
      .single();

    console.log('Database query result:', {
      hasData: !!userCredit,
      tier: userCredit?.subscription_tier,
      status: userCredit?.subscription_status,
      subId: userCredit?.subscription_id,
    });

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = no rows returned
      throw createBillingError('DATABASE_ERROR', error.message);
    }

    // If no user_credits record exists, create one as free
    if (!userCredit) {
      const { error: createError } = await supabase.from('user_credits').insert({
        user_id: userId,
        subscription_tier: 'free',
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

    // Map subscription_tier and subscription_status to status
    let status: SubscriptionStatus = 'free';
    if (userCredit.subscription_status) {
      status = userCredit.subscription_status as SubscriptionStatus;
    } else if (userCredit.subscription_tier === 'pro') {
      status = 'active';
    }

    // Calculate remaining credits
    const creditsRemaining = Math.max(0, userCredit.daily_limit - userCredit.credits_used);

    // Build response
    const response: BillingStatusResponse = {
      status: status,
      subscriptionId: userCredit.subscription_id,
      customerPortalUrl: userCredit.customer_portal_url || null,
      canCancel: status === 'active' && !!userCredit.subscription_id,
      creditsUsed: userCredit.credits_used,
      dailyLimit: userCredit.daily_limit,
      creditsRemaining: creditsRemaining,
      resetAt: userCredit.credits_reset_at,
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

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';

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

export async function GET(req: NextRequest) {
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

    // Get user's subscription status
    const userId = authenticatedSession.user.tenant_id;

    // Get current subscription data
    const { data: subscription, error } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      // Not found is ok
      console.error('Error fetching subscription:', error);
      return NextResponse.json({ error: 'Failed to fetch subscription status' }, { status: 500 });
    }

    // Get payment method
    const { data: paymentMethod } = await supabase
      .from('payment_methods')
      .select('*')
      .eq('user_id', userId)
      .eq('is_default', true)
      .single();

    // Check credit status
    const { data: creditStatus } = await supabase.rpc('can_use_ai_operation', {
      p_user_id: userId,
    });

    return NextResponse.json({
      subscription: {
        tier: subscription?.subscription_tier || 'free',
        status: subscription?.subscription_status || null,
        dailyLimit: subscription?.daily_limit || 10,
        creditsUsed: creditStatus?.credits_used || 0,
        creditsRemaining: creditStatus?.remaining || 10,
        resetAt: creditStatus?.reset_at || null,
        renewsAt: subscription?.subscription_renewed_at || null,
        expiresAt: subscription?.subscription_expires_at || null,
        subscriptionId: subscription?.subscription_id || null,
        customerId: subscription?.customer_id || null,
      },
      paymentMethod: paymentMethod
        ? {
            cardBrand: paymentMethod.card_brand,
            cardLastFour: paymentMethod.card_last_four,
          }
        : null,
      canUseAI: creditStatus?.can_use_ai || false,
    });
  } catch (error) {
    console.error('Subscription status error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

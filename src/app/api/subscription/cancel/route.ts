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

    const tenantId = authenticatedSession.user.tenant_id;

    // Get user's subscription ID
    const { data: subscription, error: fetchError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();

    if (fetchError || !subscription?.lemon_squeezy_subscription_id) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 404 });
    }

    if (subscription.status !== 'active' && subscription.status !== 'past_due') {
      console.log('Subscription not active:', {
        status: subscription.status,
        lemon_squeezy_subscription_id: subscription.lemon_squeezy_subscription_id,
      });
      return NextResponse.json({ error: 'Subscription is not active' }, { status: 400 });
    }

    console.log('Attempting to cancel LemonSqueezy subscription via API:', {
      subscription_id: subscription.lemon_squeezy_subscription_id,
      url: `${LEMONSQUEEZY_API_URL}/subscriptions/${subscription.lemon_squeezy_subscription_id}`,
    });

    // Cancel subscription at LemonSqueezy
    const response = await fetch(
      `${LEMONSQUEEZY_API_URL}/subscriptions/${subscription.lemon_squeezy_subscription_id}`,
      {
        method: 'DELETE',
        headers: {
          Accept: 'application/vnd.api+json',
          Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        },
      }
    );

    console.log('LemonSqueezy API response:', {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('LemonSqueezy cancellation error:', error);
      return NextResponse.json(
        { error: 'Failed to cancel subscription' },
        { status: response.status }
      );
    }

    // The webhook will handle updating the database status
    // But we can update it immediately for better UX
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        status: 'cancelled',
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId);

    if (updateError) {
      console.error('Error updating subscription status:', updateError);
    }

    return NextResponse.json({
      message: 'Subscription cancelled successfully',
      endsAt: 'end of billing period',
    });
  } catch (error) {
    console.error('Subscription cancellation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

    // Get user's subscription ID
    const { data: userCredits, error: fetchError } = await supabase
      .from('user_credits')
      .select('subscription_id, subscription_status, subscription_end_date')
      .eq('user_id', userId)
      .single();

    if (fetchError || !userCredits?.subscription_id) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 404 });
    }

    if (
      userCredits.subscription_status !== 'active' &&
      userCredits.subscription_status !== 'past_due'
    ) {
      return NextResponse.json({ error: 'Subscription is not active' }, { status: 400 });
    }

    // Cancel subscription at LemonSqueezy
    const response = await fetch(
      `${LEMONSQUEEZY_API_URL}/subscriptions/${userCredits.subscription_id}`,
      {
        method: 'DELETE',
        headers: {
          Accept: 'application/vnd.api+json',
          Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        },
      }
    );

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
      .from('user_credits')
      .update({
        subscription_status: 'cancelled',
        last_webhook_event: 'manual_cancellation',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('Error updating subscription status:', updateError);
    }

    return NextResponse.json({
      message: 'Subscription cancelled successfully',
      endsAt: userCredits.subscription_end_date || 'end of billing period',
    });
  } catch (error) {
    console.error('Subscription cancellation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

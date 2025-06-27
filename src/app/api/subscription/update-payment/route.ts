import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';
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

export async function POST(req: NextRequest) {
  try {
    // Verify user is authenticated
    const session = await getSessionFromCookie();
    if (!session || !session.authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.userId || null;

    // Get user's subscription
    const { data: subscription, error } = await supabase
      .from('user_credits')
      .select('customer_id, subscription_id')
      .eq('user_id', userId)
      .single();

    if (error || !subscription?.customer_id) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 400 });
    }

    // Create a customer portal URL with LemonSqueezy
    const response = await fetch(
      `https://api.lemonsqueezy.com/v1/customers/${subscription.customer_id}/portal`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('Failed to create customer portal:', await response.text());
      return NextResponse.json(
        { error: 'Failed to create customer portal session' },
        { status: 500 }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      updateUrl: data.data.attributes.url,
    });
  } catch (error) {
    console.error('Update payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

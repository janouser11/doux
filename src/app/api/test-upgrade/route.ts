import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    // Verify user is authenticated
    const session = await getSessionFromCookie();
    if (!session || !session.authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createClient();

    // Update user to pro status (for testing)
    const { error } = await supabase
      .from('user_credits')
      .update({
        subscription_tier: 'pro',
        daily_limit: 100,
        subscription_status: 'active',
        subscription_id: 'test_' + Date.now(),
        customer_id: 'test_customer',
        subscription_renews_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
      })
      .eq('user_id', 'single-user');

    if (error) {
      console.error('Error updating subscription:', error);
      return NextResponse.json({ error: 'Failed to update subscription' }, { status: 500 });
    }

    return NextResponse.json({
      message: 'Successfully upgraded to Pro (test mode)',
      redirect: '/billing?upgraded=true',
    });
  } catch (error) {
    console.error('Test upgrade error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

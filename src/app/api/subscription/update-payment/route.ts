import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { getCustomerPortalUrl } from '@/lib/lemonsqueezy';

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

    // Get user's subscription
    const { data: subscription, error } = await supabase
      .from('user_credits')
      .select('customer_id, subscription_id')
      .eq('user_id', userId)
      .single();

    if (error || !subscription?.customer_id) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 400 });
    }

    // Get customer portal URL using the helper function
    const portalUrl = await getCustomerPortalUrl(subscription.customer_id);

    if (!portalUrl) {
      return NextResponse.json({ error: 'Failed to get customer portal URL' }, { status: 500 });
    }

    return NextResponse.json({
      updateUrl: portalUrl,
    });
  } catch (error) {
    console.error('Update payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

// TEMPORARY: This endpoint manually activates a subscription for testing
// In production, this should only be triggered by Lemon Squeezy webhooks
export async function POST(request: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user?.tenant_id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const tenantId = session.user.tenant_id;
    
    // Update user_credits to pro subscription
    const { error } = await supabase
      .from('user_credits')
      .upsert({
        user_id: tenantId,
        subscription_tier: 'pro',
        subscription_status: 'active',
        subscription_id: 'test_' + Date.now(), // Temporary test ID
        daily_limit: 100,
        credits_used: 0,
        credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }, {
        onConflict: 'user_id'
      });
    
    if (error) {
      console.error('Database error:', error);
      return NextResponse.json({ error: 'Failed to activate subscription' }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Subscription activated successfully' 
    });
    
  } catch (error) {
    console.error('Error activating subscription:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
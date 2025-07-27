import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function GET(request: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user?.tenant_id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const tenantId = session.user.tenant_id;
    
    // Check user_credits for subscription status
    const { data: userCredit, error } = await supabase
      .from('user_credits')
      .select('subscription_tier, subscription_status, subscription_id')
      .eq('user_id', tenantId)
      .single();
    
    if (error && error.code !== 'PGRST116') {
      console.error('Database error:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
    
    // Determine if user has active subscription
    const hasActiveSubscription = userCredit && 
      userCredit.subscription_tier === 'pro' && 
      (userCredit.subscription_status === 'active' || !userCredit.subscription_status);
    
    return NextResponse.json({
      hasActiveSubscription,
      subscription_tier: userCredit?.subscription_tier || 'free',
      subscription_status: userCredit?.subscription_status || null,
      subscription_id: userCredit?.subscription_id || null
    });
    
  } catch (error) {
    console.error('Error checking subscription status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
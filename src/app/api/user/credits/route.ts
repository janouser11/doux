import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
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
  // Check authentication
  const authError = await requireAuth(req);
  if (authError) return authError;

  try {
    // For single-user mode, we use NULL as user_id
    const { data: creditStatus, error } = await supabase.rpc('can_use_ai_operation', {
      p_user_id: null,
    });

    if (error) {
      console.error('Error fetching credit status:', error);
      return NextResponse.json({ error: 'Failed to fetch credit status' }, { status: 500 });
    }

    return NextResponse.json({
      credits_used: creditStatus.credits_used,
      daily_limit: creditStatus.daily_limit,
      subscription_tier: creditStatus.subscription_tier,
      reset_at: creditStatus.reset_at,
      can_use_ai: creditStatus.can_use_ai,
      remaining: creditStatus.remaining,
    });
  } catch (error) {
    console.error('Credits API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

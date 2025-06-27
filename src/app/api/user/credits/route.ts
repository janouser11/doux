import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { checkCredits } from '@/lib/payment-credits-optimized';

export async function GET(req: NextRequest) {
  // Check authentication
  const authError = await requireAuth(req);
  if (authError) return authError;

  try {
    // For single-user mode, we use NULL as user_id
    // This now uses caching and optimized queries
    const creditStatus = await checkCredits(null);

    return NextResponse.json({
      credits_used: creditStatus.credits_used,
      daily_limit: creditStatus.daily_limit,
      subscription_tier: creditStatus.subscription_tier,
      reset_at: creditStatus.reset_at,
      can_use_ai: creditStatus.can_use_ai,
      remaining: creditStatus.remaining,
      cached: creditStatus.cached, // Include cache status for monitoring
    });
  } catch (error) {
    console.error('Credits API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

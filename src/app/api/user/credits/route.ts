import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { checkCredits } from '@/lib/payment-credits-optimized';

export async function GET(req: NextRequest) {
  // Get session from NextAuth
  const session = await getServerSession(authOptions);

  // Check authentication
  let authenticatedSession;
  try {
    authenticatedSession = requireAuthentication(session);
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    );
  }

  const tenantId = authenticatedSession.user.tenant_id;

  try {
    // Use tenant ID for multi-tenant mode
    const creditStatus = await checkCredits(tenantId);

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

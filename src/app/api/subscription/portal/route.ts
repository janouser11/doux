import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';

// Simple redirect to Lemon Squeezy customer portal
export async function GET(req: NextRequest) {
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

    // For now, redirect to Lemon Squeezy login page where users can manage subscriptions
    // In production, you'd use the actual customer portal URL from the database
    const lemonSqueezyPortalUrl = 'https://app.lemonsqueezy.com/my-orders';

    return NextResponse.redirect(lemonSqueezyPortalUrl);
  } catch (error) {
    console.error('Portal redirect error:', error);
    return NextResponse.json({ error: 'Failed to redirect to portal' }, { status: 500 });
  }
}

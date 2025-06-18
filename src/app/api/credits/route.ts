import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { getCreditStatus } from '@/lib/credits';

export async function GET(request: NextRequest) {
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
    const creditStatus = await getCreditStatus(tenantId);
    return NextResponse.json(creditStatus);
  } catch (error) {
    console.error('Daily requests API error:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch daily request status' },
      { status: 500 }
    );
  }
}

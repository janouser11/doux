import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { ConversationService } from '@/lib/db';

// GET /api/conversations - List recent conversations
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);

  try {
    const authenticatedSession = requireAuthentication(session);
    const tenantId = authenticatedSession.user.tenant_id;

    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '10');

    const conversations = await ConversationService.getRecentConversations(tenantId, limit);

    return NextResponse.json({ conversations });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    console.error('Failed to fetch conversations:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch conversations' },
      { status: 500 }
    );
  }
}

// POST /api/conversations - Create a new conversation
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);

  try {
    const authenticatedSession = requireAuthentication(session);
    const tenantId = authenticatedSession.user.tenant_id;

    const conversationId = await ConversationService.createConversation(tenantId);

    return NextResponse.json({ conversation_id: conversationId });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    console.error('Failed to create conversation:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to create conversation' },
      { status: 500 }
    );
  }
}

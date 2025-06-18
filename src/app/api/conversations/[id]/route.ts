import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { ConversationService } from '@/lib/db';

// GET /api/conversations/[id] - Get a specific conversation
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const params = await context.params;
  const session = await getServerSession(authOptions);

  try {
    const authenticatedSession = requireAuthentication(session);
    const tenantId = authenticatedSession.user.tenant_id;
    const conversationId = params.id;

    const messages = await ConversationService.getConversation(conversationId, tenantId);

    if (messages.length === 0) {
      return NextResponse.json(
        { error: 'not_found', message: 'Conversation not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ messages });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    console.error('Failed to fetch conversation:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch conversation' },
      { status: 500 }
    );
  }
}

// DELETE /api/conversations/[id] - Delete a conversation
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const params = await context.params;
  const session = await getServerSession(authOptions);

  try {
    const authenticatedSession = requireAuthentication(session);
    const tenantId = authenticatedSession.user.tenant_id;
    const conversationId = params.id;

    await ConversationService.deleteConversation(conversationId, tenantId);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    console.error('Failed to delete conversation:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to delete conversation' },
      { status: 500 }
    );
  }
}

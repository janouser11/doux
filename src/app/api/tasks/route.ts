import { NextRequest, NextResponse } from 'next/server';
import { TaskService } from '@/lib/db';
import { TasksResponse } from '@/types';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';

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
    // Guard against invalid URLs during build time
    let searchParams: URLSearchParams;
    try {
      searchParams = new URL(request.url).searchParams;
    } catch (error) {
      // Fallback for build time - use empty search params
      searchParams = new URLSearchParams();
    }

    const view = (searchParams.get('view') as 'today' | 'week' | 'inbox' | 'all') || undefined;
    const status = searchParams.get('status') || undefined;
    const priority = searchParams.get('priority') || undefined;
    const search = searchParams.get('search') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    // Validate parameters
    if (limit > 200) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Limit cannot exceed 200' },
        { status: 400 }
      );
    }

    if (offset < 0 || limit < 1) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Invalid offset or limit' },
        { status: 400 }
      );
    }

    const result: TasksResponse = await TaskService.getTasks(
      {
        view,
        status,
        priority,
        search,
        limit,
        offset,
      },
      tenantId
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('Tasks API error:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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
    const task = await request.json();

    if (!task.title || typeof task.title !== 'string' || task.title.trim().length === 0) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Task title is required' },
        { status: 400 }
      );
    }

    if (task.title.length > 500) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Task title too long (max 500 characters)' },
        { status: 400 }
      );
    }

    const createdTask = await TaskService.createTask(
      {
        title: task.title.trim(),
        description: task.description?.trim() || undefined,
        due_date: task.due_date || undefined,
        priority: task.priority || 'medium',
        status: task.status || 'inbox',
        metadata: task.metadata || {},
      },
      tenantId
    );

    // Archive the creation operation for analytics
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_KEY!
      );

      await supabaseAdmin.rpc('archive_task_operation', {
        p_tenant_id: tenantId,
        p_original_input: `Direct creation of task: ${task.title.trim()}`,
        p_parsed_output: {
          action: 'create',
          task_data: {
            title: task.title.trim(),
            description: task.description?.trim(),
            priority: task.priority || 'medium',
            status: task.status || 'inbox',
          },
          created_via: 'direct_api',
        },
        p_task_id: createdTask.id,
        p_operation_type: 'create',
        p_success: true,
        p_error_message: null,
      });
    } catch (analyticsError) {
      // Don't fail the main operation if analytics fails
      console.warn('Analytics tracking failed for task creation:', analyticsError);
    }

    return NextResponse.json(createdTask, { status: 201 });
  } catch (error) {
    console.error('Create task error:', error);
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to create task' },
      { status: 500 }
    );
  }
}

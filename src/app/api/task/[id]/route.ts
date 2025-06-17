import { NextRequest, NextResponse } from 'next/server'
import { TaskService } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  
  // Get session from NextAuth
  const session = await getServerSession(authOptions)
  
  // Check authentication
  let authenticatedSession
  try {
    authenticatedSession = requireAuthentication(session)
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    )
  }
  
  const tenantId = authenticatedSession.user.tenant_id
  
  try {
    const task = await TaskService.getTaskById(id, tenantId)
    
    if (!task) {
      return NextResponse.json(
        { error: 'not_found', message: 'Task not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json(task)
    
  } catch (error) {
    console.error('Get task error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch task' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  
  // Get session from NextAuth
  const session = await getServerSession(authOptions)
  
  // Check authentication
  let authenticatedSession
  try {
    authenticatedSession = requireAuthentication(session)
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    )
  }
  
  const tenantId = authenticatedSession.user.tenant_id
  
  try {
    const updates = await request.json()
    
    // Validate updates
    if (updates.title !== undefined) {
      if (typeof updates.title !== 'string' || updates.title.trim().length === 0) {
        return NextResponse.json(
          { error: 'bad_request', message: 'Task title must be a non-empty string' },
          { status: 400 }
        )
      }
      if (updates.title.length > 500) {
        return NextResponse.json(
          { error: 'bad_request', message: 'Task title too long (max 500 characters)' },
          { status: 400 }
        )
      }
      updates.title = updates.title.trim()
    }
    
    if (updates.description !== undefined && updates.description !== null) {
      updates.description = updates.description.trim() || null
    }
    
    const updatedTask = await TaskService.updateTask(id, updates, tenantId)
    
    // Archive the update operation for analytics
    try {
      const { createClient } = await import('@supabase/supabase-js')
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_KEY!
      )
      
      await supabaseAdmin.rpc('archive_task_operation', {
        p_tenant_id: tenantId,
        p_original_input: `Direct update of task: ${updatedTask.title}`,
        p_parsed_output: { 
          action: 'update',
          task_id: id,
          updates: updates,
          updated_via: 'direct_api'
        },
        p_task_id: id,
        p_operation_type: 'update',
        p_success: true,
        p_error_message: null
      })
    } catch (analyticsError) {
      // Don't fail the main operation if analytics fails
      console.warn('Analytics tracking failed for task update:', analyticsError)
    }
    
    return NextResponse.json(updatedTask)
    
  } catch (error) {
    console.error('Update task error:', error)
    
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        { error: 'not_found', message: 'Task not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to update task' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  
  // Get session from NextAuth
  const session = await getServerSession(authOptions)
  
  // Check authentication
  let authenticatedSession
  try {
    authenticatedSession = requireAuthentication(session)
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    )
  }
  
  const tenantId = authenticatedSession.user.tenant_id
  
  try {
    // Get task details before deletion for archiving
    const taskToDelete = await TaskService.getTaskById(id, tenantId)
    
    if (!taskToDelete) {
      return NextResponse.json(
        { error: 'not_found', message: 'Task not found' },
        { status: 404 }
      )
    }
    
    // Delete the task
    await TaskService.deleteTask(id, tenantId)
    
    // Archive the deletion operation for analytics
    try {
      const { createClient } = await import('@supabase/supabase-js')
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_KEY!
      )
      
      await supabaseAdmin.rpc('archive_task_operation', {
        p_tenant_id: tenantId,
        p_original_input: `Direct deletion of task: ${taskToDelete.title}`,
        p_parsed_output: { 
          action: 'delete',
          task_id: id,
          task_title: taskToDelete.title,
          deleted_via: 'direct_api'
        },
        p_task_id: id,
        p_operation_type: 'delete',
        p_success: true,
        p_error_message: null
      })
    } catch (analyticsError) {
      // Don't fail the main operation if analytics fails
      console.warn('Analytics tracking failed for task deletion:', analyticsError)
    }
    
    return NextResponse.json({ message: 'Task deleted successfully' })
    
  } catch (error) {
    console.error('Delete task error:', error)
    
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        { error: 'not_found', message: 'Task not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to delete task' },
      { status: 500 }
    )
  }
}
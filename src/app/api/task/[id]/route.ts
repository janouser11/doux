import { NextRequest, NextResponse } from 'next/server'
import { TaskService } from '@/lib/db'
import { requireAuth } from '@/lib/auth-server'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Auth temporarily disabled for testing
  // const authError = requireAuth(request)
  // if (authError) return authError
  
  try {
    const task = await TaskService.getTaskById(params.id)
    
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
  { params }: { params: { id: string } }
) {
  // Auth temporarily disabled for testing
  // const authError = requireAuth(request)
  // if (authError) return authError
  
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
    
    const updatedTask = await TaskService.updateTask(params.id, updates)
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
  { params }: { params: { id: string } }
) {
  // Auth temporarily disabled for testing
  // const authError = requireAuth(request)
  // if (authError) return authError
  
  try {
    await TaskService.deleteTask(params.id)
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
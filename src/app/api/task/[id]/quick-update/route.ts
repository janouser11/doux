import { NextRequest, NextResponse } from 'next/server'
import { TaskService } from '@/lib/db'
import { Status, Priority } from '@/types'
import { getServerSession } from 'next-auth'
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth'

const VALID_STATUSES: Status[] = ['inbox', 'active', 'completed', 'archived']
const VALID_PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent']

export async function POST(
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
    const { status, priority } = await request.json()
    
    const updates: { status?: Status; priority?: Priority } = {}
    
    // Validate and set status
    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { 
            error: 'bad_request', 
            message: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` 
          },
          { status: 400 }
        )
      }
      updates.status = status
    }
    
    // Validate and set priority
    if (priority !== undefined) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return NextResponse.json(
          { 
            error: 'bad_request', 
            message: `Invalid priority. Must be one of: ${VALID_PRIORITIES.join(', ')}` 
          },
          { status: 400 }
        )
      }
      updates.priority = priority
    }
    
    // Check if there are any updates to make
    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: 'bad_request', message: 'No valid updates provided' },
        { status: 400 }
      )
    }
    
    const updatedTask = await TaskService.updateTask(id, updates, tenantId)
    return NextResponse.json(updatedTask)
    
  } catch (error) {
    console.error('Quick update task error:', error)
    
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
import { NextRequest, NextResponse } from 'next/server'
import { TaskService } from '@/lib/db'
import { format, isValid, parseISO } from 'date-fns'
import { getServerSession } from 'next-auth'
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth'

export async function GET(request: NextRequest) {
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
    // Guard against invalid URLs during build time
    let searchParams: URLSearchParams;
    try {
      searchParams = new URL(request.url).searchParams;
    } catch (error) {
      // Fallback for build time - use empty search params
      searchParams = new URLSearchParams();
    }
    
    let date = searchParams.get('date')
    const type = searchParams.get('type') as 'daily' | 'weekly' || 'daily'
    
    // Validate and default date
    if (!date) {
      date = format(new Date(), 'yyyy-MM-dd')
    } else {
      const parsedDate = parseISO(date)
      if (!isValid(parsedDate)) {
        return NextResponse.json(
          { error: 'bad_request', message: 'Invalid date format. Use YYYY-MM-DD' },
          { status: 400 }
        )
      }
    }
    
    // Validate type
    if (type !== 'daily' && type !== 'weekly') {
      return NextResponse.json(
        { error: 'bad_request', message: 'Type must be "daily" or "weekly"' },
        { status: 400 }
      )
    }
    
    const summary = await TaskService.getSummary(date, type, tenantId)
    return NextResponse.json(summary)
    
  } catch (error) {
    console.error('Summary API error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch summary' },
      { status: 500 }
    )
  }
}
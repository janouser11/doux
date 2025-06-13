import { NextRequest, NextResponse } from 'next/server'
import { TaskService } from '@/lib/db'
import { format, isValid, parseISO } from 'date-fns'
import { requireAuth } from '@/lib/auth-server'

export async function GET(request: NextRequest) {
  // Auth temporarily disabled for testing
  // const authError = requireAuth(request)
  // if (authError) return authError
  
  try {
    const { searchParams } = new URL(request.url)
    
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
    
    const summary = await TaskService.getSummary(date, type)
    return NextResponse.json(summary)
    
  } catch (error) {
    console.error('Summary API error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch summary' },
      { status: 500 }
    )
  }
}
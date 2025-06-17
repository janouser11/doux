import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-nextauth'
import { requireAuthentication } from '@/lib/auth-server-utils'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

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
  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') || 'operations'
  const days = parseInt(searchParams.get('days') || '30')
  
  try {
    if (type === 'operations') {
      // Get task operations archive
      const { data: operations, error } = await supabaseAdmin
        .from('task_archive')
        .select('*')
        .eq('tenant_id', tenantId)
        .gte('created_at', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(1000)
      
      if (error) {
        throw error
      }
      
      // Calculate summary statistics
      const summary = {
        total_operations: operations.length,
        operations_by_type: operations.reduce((acc: Record<string, number>, op) => {
          acc[op.operation_type] = (acc[op.operation_type] || 0) + 1
          return acc
        }, {}),
        success_rate: operations.length > 0 
          ? (operations.filter(op => op.success).length / operations.length * 100).toFixed(2)
          : 0,
        recent_operations: operations.slice(0, 10)
      }
      
      return NextResponse.json({
        type: 'operations',
        days_requested: days,
        summary,
        operations: operations.slice(0, 100) // Limit response size
      })
      
    } else if (type === 'metrics') {
      // Get daily usage metrics
      const { data: metrics, error } = await supabaseAdmin
        .from('daily_usage_metrics')
        .select('*')
        .gte('date', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .order('date', { ascending: false })
      
      if (error) {
        throw error
      }
      
      const summary = {
        total_days: metrics.length,
        avg_daily_operations: metrics.length > 0
          ? (metrics.reduce((sum, m) => sum + (m.total_api_operations || 0), 0) / metrics.length).toFixed(2)
          : 0,
        total_tasks_created: metrics.reduce((sum, m) => sum + (m.total_tasks_created || 0), 0),
        most_active_day: metrics.reduce((max, m) => 
          (m.total_api_operations || 0) > (max.total_api_operations || 0) ? m : max
        , metrics[0] || {})
      }
      
      return NextResponse.json({
        type: 'metrics',
        days_requested: days,
        summary,
        metrics
      })
      
    } else if (type === 'insights') {
      // Get task operations for ML insights
      const { data: operations, error } = await supabaseAdmin
        .from('task_archive')
        .select('original_input, parsed_output, operation_type, success, created_at')
        .eq('tenant_id', tenantId)
        .eq('success', true)
        .gte('created_at', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(500)
      
      if (error) {
        throw error
      }
      
      // Analyze patterns
      const patterns = {
        common_words: extractCommonWords(operations.map(op => op.original_input)),
        operation_patterns: analyzeOperationPatterns(operations),
        time_patterns: analyzeTimePatterns(operations),
        success_patterns: operations.filter(op => op.success).length / Math.max(operations.length, 1) * 100
      }
      
      return NextResponse.json({
        type: 'insights',
        days_requested: days,
        total_analyzed: operations.length,
        patterns
      })
      
    } else {
      return NextResponse.json(
        { error: 'bad_request', message: 'Invalid type. Use: operations, metrics, or insights' },
        { status: 400 }
      )
    }
    
  } catch (error) {
    console.error('Analytics error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Failed to fetch analytics' },
      { status: 500 }
    )
  }
}

// Helper functions for insights
function extractCommonWords(inputs: string[]): string[] {
  const words = inputs
    .join(' ')
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 3)
  
  const wordCount: Record<string, number> = {}
  words.forEach(word => {
    wordCount[word] = (wordCount[word] || 0) + 1
  })
  
  return Object.entries(wordCount)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 10)
    .map(([word]) => word)
}

function analyzeOperationPatterns(operations: any[]): Record<string, any> {
  const byType = operations.reduce((acc, op) => {
    acc[op.operation_type] = (acc[op.operation_type] || 0) + 1
    return acc
  }, {})
  
  return {
    by_type: byType,
    most_common: Object.entries(byType).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'none'
  }
}

function analyzeTimePatterns(operations: any[]): Record<string, any> {
  const byHour = operations.reduce((acc, op) => {
    const hour = new Date(op.created_at).getHours()
    acc[hour] = (acc[hour] || 0) + 1
    return acc
  }, {} as Record<number, number>)
  
  const mostActiveHour = Object.entries(byHour)
    .sort(([,a], [,b]) => b - a)[0]?.[0] || '0'
  
  return {
    by_hour: byHour,
    most_active_hour: parseInt(mostActiveHour),
    peak_activity: `${mostActiveHour}:00 - ${parseInt(mostActiveHour) + 1}:00`
  }
}
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export const runtime = 'edge'

export async function GET() {
  try {
    // Basic health check
    const checks = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      checks: {
        api: true,
        env: true,
        database: false,
      },
    }

    // Check critical environment variables
    const requiredEnvVars = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'CLAUDE_API_KEY',
      'NEXTAUTH_SECRET',
    ]

    const missingEnvVars = requiredEnvVars.filter(
      (varName) => !process.env[varName]
    )

    if (missingEnvVars.length > 0) {
      checks.status = 'unhealthy'
      checks.checks.env = false
      return NextResponse.json(checks, { status: 503 })
    }

    // Quick database connectivity check
    try {
      const { error } = await supabase
        .from('tasks')
        .select('id')
        .limit(1)
        .single()

      // No error or 'no rows' error means database is accessible
      if (!error || error.code === 'PGRST116') {
        checks.checks.database = true
      } else {
        checks.status = 'unhealthy'
        checks.checks.database = false
      }
    } catch (dbError) {
      checks.status = 'unhealthy'
      checks.checks.database = false
    }

    const statusCode = checks.status === 'healthy' ? 200 : 503

    return NextResponse.json(checks, { 
      status: statusCode,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    })
  } catch (error) {
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'Internal health check error',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    )
  }
}
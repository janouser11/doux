import { NextRequest, NextResponse } from 'next/server'
import { validatePassword, createSession, createSessionCookie, checkRateLimit } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json()
    
    if (!password) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Password is required' },
        { status: 400 }
      )
    }
    
    // Rate limiting for login attempts
    const clientIp = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
    const rateLimit = checkRateLimit(`auth:${clientIp}`, 5, 60 * 60 * 1000) // 5 attempts per hour
    
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: 'rate_limit',
          message: 'Too many login attempts. Try again later.',
          retry_after: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
        },
        { status: 429 }
      )
    }
    
    if (!validatePassword(password)) {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Invalid password' },
        { status: 401 }
      )
    }
    
    const sessionId = await createSession(password)
    const isProduction = process.env.NODE_ENV === 'production'
    const sessionCookie = createSessionCookie(sessionId, isProduction)
    
    const response = NextResponse.json({
      message: 'Authentication successful',
      session_id: sessionId,
    })
    
    response.cookies.set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.options
    )
    
    return response
  } catch (error) {
    console.error('Auth error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Authentication failed' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const response = NextResponse.json({ message: 'Logged out successfully' })
    
    response.cookies.set('task_session', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    })
    
    return response
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json(
      { error: 'internal_error', message: 'Logout failed' },
      { status: 500 }
    )
  }
}
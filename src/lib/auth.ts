import { NextRequest, NextResponse } from 'next/server'

const SESSION_COOKIE_NAME = 'task_session'
const SESSION_DURATION = 24 * 60 * 60 * 1000 // 24 hours in milliseconds

interface SessionData {
  hash: string
  timestamp: number
}

// In-memory session store (in production, use Redis or database)
const sessions = new Map<string, SessionData>()

// Simple hash function for Edge Runtime compatibility
async function simpleHash(text: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(text)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

export async function hashPassword(password: string, timestamp: number): Promise<string> {
  return await simpleHash(password + timestamp.toString())
}

export function validatePassword(password: string): boolean {
  const sitePassword = process.env.SITE_PASSWORD
  if (!sitePassword) {
    console.error('SITE_PASSWORD environment variable not set')
    return false
  }
  return password === sitePassword
}

export async function createSession(password: string): Promise<string> {
  const timestamp = Date.now()
  const hash = await hashPassword(password, timestamp)
  const sessionId = await simpleHash(hash + Math.random().toString())
  
  sessions.set(sessionId, { hash, timestamp })
  
  // Clean up old sessions
  cleanupExpiredSessions()
  
  return sessionId
}

export function validateSession(sessionId: string): boolean {
  const session = sessions.get(sessionId)
  if (!session) return false
  
  const now = Date.now()
  if (now - session.timestamp > SESSION_DURATION) {
    sessions.delete(sessionId)
    return false
  }
  
  // Extend session
  session.timestamp = now
  return true
}

export function invalidateSession(sessionId: string): void {
  sessions.delete(sessionId)
}

export function cleanupExpiredSessions(): void {
  const now = Date.now()
  for (const [sessionId, session] of Array.from(sessions.entries())) {
    if (now - session.timestamp > SESSION_DURATION) {
      sessions.delete(sessionId)
    }
  }
}

export function getSessionFromRequest(request: NextRequest): string | null {
  // Check cookie first
  const cookieSession = request.cookies.get(SESSION_COOKIE_NAME)?.value
  if (cookieSession && validateSession(cookieSession)) {
    return cookieSession
  }
  
  // Check Authorization header
  const authHeader = request.headers.get('Authorization')
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7)
    if (validateSession(token)) {
      return token
    }
  }
  
  return null
}

export function createSessionCookie(sessionId: string, isProduction: boolean = false): {
  name: string
  value: string
  options: {
    httpOnly: boolean
    secure: boolean
    sameSite: 'lax'
    maxAge: number
    path: string
  }
} {
  return {
    name: SESSION_COOKIE_NAME,
    value: sessionId,
    options: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: SESSION_DURATION / 1000,
      path: '/',
    },
  }
}

export function requireAuth(request: NextRequest): NextResponse | null {
  const sessionId = getSessionFromRequest(request)
  
  if (!sessionId) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    )
  }
  
  return null
}

// Rate limiting (simple in-memory implementation)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 100,
  windowMs: number = 60 * 1000 // 1 minute
): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now()
  const windowStart = now - windowMs
  
  // Clean up old entries
  for (const [key, data] of Array.from(rateLimitStore.entries())) {
    if (data.resetTime < now) {
      rateLimitStore.delete(key)
    }
  }
  
  const current = rateLimitStore.get(identifier)
  
  if (!current || current.resetTime < now) {
    // New window
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    })
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetTime: now + windowMs,
    }
  }
  
  if (current.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: current.resetTime,
    }
  }
  
  current.count++
  return {
    allowed: true,
    remaining: maxRequests - current.count,
    resetTime: current.resetTime,
  }
}
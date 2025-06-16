import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // Add security headers
  const response = NextResponse.next()
  
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'no-referrer')
  // Only set CSP in production
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';"
    )
  }

  // Public routes that don't require authentication
  const publicPaths = [
    '/auth/signin',
    '/auth/error',
    '/api/auth',
  ]
  
  // Check if this is a public path
  const isPublicPath = publicPaths.some(path => pathname.startsWith(path))
  
  // Skip auth check for public paths, static files, and health checks
  if (isPublicPath || 
      pathname.startsWith('/_next') || 
      pathname.startsWith('/api/health') ||
      pathname === '/favicon.ico') {
    return response
  }

  // Get the token from NextAuth
  const token = await getToken({ 
    req: request, 
    secret: process.env.NEXTAUTH_SECRET 
  })

  // If no token and trying to access protected route, redirect to sign in
  if (!token) {
    try {
      const signInUrl = new URL('/auth/signin', request.url)
      signInUrl.searchParams.set('callbackUrl', request.url)
      return NextResponse.redirect(signInUrl)
    } catch (error) {
      // Fallback for invalid URLs during build time
      return NextResponse.redirect('/auth/signin')
    }
  }

  // If token exists but no tenant_id, something went wrong
  if (!token.tenant_id) {
    console.error('Token exists but no tenant_id found:', token)
    try {
      const signInUrl = new URL('/auth/signin', request.url)
      signInUrl.searchParams.set('error', 'no-tenant')
      return NextResponse.redirect(signInUrl)
    } catch (error) {
      // Fallback for invalid URLs during build time
      return NextResponse.redirect('/auth/signin?error=no-tenant')
    }
  }

  // Add tenant_id to request headers for API routes
  if (pathname.startsWith('/api/')) {
    response.headers.set('x-tenant-id', token.tenant_id as string)
  }
  
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { checkRateLimit } from '@/lib/auth';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Debug logging for all requests
  console.log('=== MIDDLEWARE EXECUTING ===', pathname, new Date().toISOString());
  console.log('Middleware - Request:', pathname, request.nextUrl.search);
  console.log('Method:', request.method);
  console.log(
    'Middleware - VERCEL_PROTECTION_BYPASS exists:',
    !!process.env.VERCEL_PROTECTION_BYPASS
  );

  // Skip authentication for webhook endpoints
  if (
    pathname.startsWith('/api/billing/webhook') ||
    pathname.startsWith('/api/webhooks/lemonsqueezy')
  ) {
    console.log('✅ WEBHOOK BYPASS - Skipping auth for:', pathname);
    const response = NextResponse.next();

    // Still add security headers for webhooks
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'no-referrer');

    return response;
  }

  // Handle Vercel Protection Bypass for all /api/auth requests
  if (pathname.startsWith('/api/auth')) {
    console.log('Middleware - Auth request detected:', pathname);

    if (process.env.VERCEL_PROTECTION_BYPASS) {
      console.log(
        'Middleware - Bypass env var found:',
        process.env.VERCEL_PROTECTION_BYPASS.substring(0, 10) + '...'
      );
      const url = request.nextUrl.clone();

      if (!url.searchParams.has('x-vercel-protection-bypass')) {
        console.log('Middleware - Adding bypass parameter to:', url.toString());
        url.searchParams.set('x-vercel-protection-bypass', process.env.VERCEL_PROTECTION_BYPASS);
        console.log('Middleware - Redirecting to:', url.toString());
        return NextResponse.redirect(url);
      } else {
        console.log('Middleware - Bypass parameter already exists');
      }
    } else {
      console.log('Middleware - No bypass env var found');
    }
  }

  // Add security headers
  const response = NextResponse.next();

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'no-referrer');

  // Content Security Policy configuration
  const cspDirectives = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      "'unsafe-eval'",
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': [
      "'self'",
      'data:',
      'https://*.googleusercontent.com',
      'https://www.google-analytics.com',
    ],
    'connect-src': [
      "'self'",
      'https://api.anthropic.com',
      'https://*.supabase.co',
      'https://*.googleusercontent.com',
      'https://www.google-analytics.com',
      'https://www.googletagmanager.com',
      'https://api.lemonsqueezy.com',
    ],
  };

  // Build CSP string from configuration
  const cspString = Object.entries(cspDirectives)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');

  console.log('Setting CSP header in middleware...');
  response.headers.set('Content-Security-Policy', cspString);
  console.log('CSP header set in middleware:', response.headers.get('Content-Security-Policy'));

  // Public routes that don't require authentication
  const publicPaths = [
    '/auth/signin',
    '/auth/error',
    '/api/auth',
    '/api/webhooks',
    '/api/billing/webhook',
  ];

  // Check if this is a public path
  const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));

  // Skip auth check for public paths, static files, and health checks
  if (
    isPublicPath ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/health') ||
    pathname === '/favicon.ico'
  ) {
    return response;
  }

  // Get the token from NextAuth
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Apply rate limiting for billing endpoints (but not webhooks)
  if (pathname.startsWith('/api/billing/') && !pathname.startsWith('/api/billing/webhook')) {
    const clientIP =
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';

    // Different rate limits for different billing endpoints
    let maxRequests = 100; // default
    let windowMs = 60000; // 1 minute

    if (pathname === '/api/billing/checkout') {
      maxRequests = 5;
      windowMs = 60 * 60 * 1000; // 1 hour
    } else if (pathname === '/api/billing/cancel') {
      maxRequests = 5;
      windowMs = 24 * 60 * 60 * 1000; // 1 day
    } else if (pathname === '/api/billing/status') {
      maxRequests = 60;
      windowMs = 60000; // 1 minute
    }

    const rateLimitResult = checkRateLimit(
      `billing:${pathname}:${clientIP}`,
      maxRequests,
      windowMs
    );

    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString(),
            'X-RateLimit-Limit': maxRequests.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toISOString(),
          },
        }
      );
    }

    // Add rate limit headers to response
    response.headers.set('X-RateLimit-Limit', maxRequests.toString());
    response.headers.set('X-RateLimit-Remaining', rateLimitResult.remaining.toString());
    response.headers.set('X-RateLimit-Reset', new Date(rateLimitResult.resetTime).toISOString());
  }

  // If no token and trying to access protected route, redirect to sign in
  if (!token) {
    try {
      const signInUrl = new URL('/auth/signin', request.url);
      signInUrl.searchParams.set('callbackUrl', request.url);
      return NextResponse.redirect(signInUrl);
    } catch (error) {
      // Fallback for invalid URLs during build time
      return NextResponse.redirect('/auth/signin');
    }
  }

  // If token exists but no tenant_id, something went wrong
  if (!token.tenant_id) {
    console.error('Token exists but no tenant_id found:', token);
    try {
      const signInUrl = new URL('/auth/signin', request.url);
      signInUrl.searchParams.set('error', 'no-tenant');
      return NextResponse.redirect(signInUrl);
    } catch (error) {
      // Fallback for invalid URLs during build time
      return NextResponse.redirect('/auth/signin?error=no-tenant');
    }
  }

  // Add tenant_id to request headers for API routes
  if (pathname.startsWith('/api/')) {
    response.headers.set('x-tenant-id', token.tenant_id as string);
  }

  return response;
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
};

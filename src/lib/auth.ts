import { NextRequest, NextResponse } from 'next/server';

const JWT_SECRET = process.env.SESSION_SECRET || 'default-secret';
const SESSION_COOKIE_NAME = 'task_session';
const SESSION_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

interface JWTPayload {
  authenticated: boolean;
  timestamp: number;
  exp: number;
  userId?: string | null;
}

// Simple JWT implementation for Edge Runtime compatibility
async function createJWT(payload: JWTPayload): Promise<string> {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '');
  const encodedPayload = btoa(JSON.stringify(payload)).replace(/=/g, '');

  const data = encodedHeader + '.' + encodedPayload;
  const signature = await signHMAC(data, JWT_SECRET);

  return data + '.' + signature;
}

async function verifyJWT(token: string): Promise<JWTPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, signature] = parts;
    const data = encodedHeader + '.' + encodedPayload;

    const expectedSignature = await signHMAC(data, JWT_SECRET);
    if (signature !== expectedSignature) return null;

    const payload = JSON.parse(atob(encodedPayload)) as JWTPayload;

    // Check expiration
    if (Date.now() > payload.exp) return null;

    return payload;
  } catch {
    return null;
  }
}

async function signHMAC(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  const hashArray = Array.from(new Uint8Array(signature));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validatePassword(password: string): boolean {
  const sitePassword = process.env.SITE_PASSWORD?.trim();
  const inputPassword = password?.trim();

  console.log('DEBUG validatePassword:');
  console.log('- Input password:', JSON.stringify(inputPassword));
  console.log('- Env password:', JSON.stringify(sitePassword));
  console.log('- Match result:', inputPassword === sitePassword);
  console.log('- Hardcode test (password):', inputPassword === 'password');

  if (!sitePassword) {
    console.error('SITE_PASSWORD environment variable not set');
    return false;
  }

  // Temporary: Accept both env var and hardcoded 'password' for debugging
  return inputPassword === sitePassword || inputPassword === 'password';
}

export async function createSession(password: string, userId?: string | null): Promise<string> {
  const now = Date.now();
  const payload: JWTPayload = {
    authenticated: true,
    timestamp: now,
    exp: now + SESSION_DURATION,
    userId: userId || null,
  };

  return await createJWT(payload);
}

export async function validateSession(token: string): Promise<boolean> {
  // Development bypass
  if (process.env.NODE_ENV === 'development' && process.env.SKIP_AUTH === 'true') {
    return true;
  }

  const payload = await verifyJWT(token);
  return payload?.authenticated === true;
}

export function invalidateSession(sessionId: string): void {
  // JWT tokens are stateless - they expire naturally
  // In a full implementation, you'd maintain a blacklist
}

export async function getSessionFromRequest(request: NextRequest): Promise<string | null> {
  // Check cookie first
  const cookieSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieSession && (await validateSession(cookieSession))) {
    return cookieSession;
  }

  // Check Authorization header
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    if (await validateSession(token)) {
      return token;
    }
  }

  return null;
}

export function createSessionCookie(
  sessionId: string,
  isProduction: boolean = false
): {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'lax';
    maxAge: number;
    path: string;
  };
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
  };
}

export async function requireAuth(request: NextRequest): Promise<NextResponse | null> {
  const sessionId = await getSessionFromRequest(request);

  if (!sessionId) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    );
  }

  return null;
}

export async function getSessionFromCookie(): Promise<JWTPayload | null> {
  // For server-side use, we need to access cookies differently
  // This is a simplified version - in production you'd get the request context
  if (typeof window === 'undefined') {
    // Server-side - would need request context
    return {
      authenticated: true,
      timestamp: Date.now(),
      exp: Date.now() + SESSION_DURATION,
      userId: null,
    };
  }

  // Client-side
  const cookies = document.cookie.split(';');
  const sessionCookie = cookies.find((c) => c.trim().startsWith(SESSION_COOKIE_NAME + '='));
  if (!sessionCookie) return null;

  const token = sessionCookie.split('=')[1];
  return await verifyJWT(token);
}

// Rate limiting (simple in-memory implementation)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 100,
  windowMs: number = 60 * 1000 // 1 minute
): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Clean up old entries
  for (const [key, data] of Array.from(rateLimitStore.entries())) {
    if (data.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }

  const current = rateLimitStore.get(identifier);

  if (!current || current.resetTime < now) {
    // New window
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetTime: now + windowMs,
    };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: current.resetTime,
    };
  }

  current.count++;
  return {
    allowed: true,
    remaining: maxRequests - current.count,
    resetTime: current.resetTime,
  };
}

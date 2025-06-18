import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    hasGoogleClientId: !!process.env.GOOGLE_CLIENT_ID,
    hasGoogleClientSecret: !!process.env.GOOGLE_CLIENT_SECRET,
    hasNextAuthUrl: !!process.env.NEXTAUTH_URL,
    hasNextAuthSecret: !!process.env.NEXTAUTH_SECRET,
    hasVercelProtectionBypass: !!process.env.VERCEL_PROTECTION_BYPASS,
    nextAuthUrl: process.env.NEXTAUTH_URL,
    clientIdPrefix: process.env.GOOGLE_CLIENT_ID
      ? process.env.GOOGLE_CLIENT_ID.substring(0, 20)
      : 'undefined',
    vercelBypassPrefix: process.env.VERCEL_PROTECTION_BYPASS
      ? process.env.VERCEL_PROTECTION_BYPASS.substring(0, 10)
      : 'undefined',
    nodeEnv: process.env.NODE_ENV,
  });
}

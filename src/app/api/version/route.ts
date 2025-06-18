import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    version: process.env.NEXT_PUBLIC_APP_VERSION || 'unknown',
    buildTime: process.env.NEXT_PUBLIC_BUILD_TIME || 'unknown',
    commitSha: process.env.NEXT_PUBLIC_COMMIT_SHA || 'unknown',
    branch: process.env.NEXT_PUBLIC_BRANCH || 'unknown',
    environment: process.env.NODE_ENV || 'production',
  });
}

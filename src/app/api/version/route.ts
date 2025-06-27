import { NextResponse } from 'next/server';

export async function GET() {
  // Always use package.json as single source of truth
  let version = 'unknown';
  try {
    version = require('../../../../package.json').version;
  } catch {
    // Fallback if package.json can't be read
  }

  const env = process.env.NODE_ENV || 'production';
  const envLabel = process.env.VERCEL_ENV === 'preview' ? 'staging' : env;

  return NextResponse.json({
    version,
    buildTime: process.env.NEXT_PUBLIC_BUILD_TIME || 'unknown',
    commitSha: process.env.NEXT_PUBLIC_COMMIT_SHA || 'unknown',
    branch: process.env.NEXT_PUBLIC_BRANCH || 'unknown',
    environment: env,
    environmentLabel: envLabel,
  });
}

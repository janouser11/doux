import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { supabase } from '@/lib/supabase';

interface HealthCheck {
  name: string;
  status: 'ok' | 'error';
  message?: string;
  responseTime?: number;
}

async function checkDatabase(): Promise<HealthCheck> {
  const start = Date.now();
  try {
    const { error } = await supabase.from('tasks').select('id').limit(1).single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    return {
      name: 'database',
      status: 'ok',
      responseTime: Date.now() - start,
    };
  } catch (error) {
    return {
      name: 'database',
      status: 'error',
      message: error instanceof Error ? error.message : 'Unknown error',
      responseTime: Date.now() - start,
    };
  }
}

async function checkClaudeAPI(): Promise<HealthCheck> {
  const start = Date.now();
  try {
    if (!process.env.CLAUDE_API_KEY) {
      throw new Error('Claude API key not configured');
    }

    return {
      name: 'claude_api',
      status: 'ok',
      message: 'API key configured',
      responseTime: Date.now() - start,
    };
  } catch (error) {
    return {
      name: 'claude_api',
      status: 'error',
      message: error instanceof Error ? error.message : 'Unknown error',
      responseTime: Date.now() - start,
    };
  }
}

async function checkEnvironment(): Promise<HealthCheck> {
  const start = Date.now();
  const requiredEnvVars = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXTAUTH_SECRET',
  ];

  const missingVars = requiredEnvVars.filter((varName) => !process.env[varName]);

  if (missingVars.length > 0) {
    return {
      name: 'environment',
      status: 'error',
      message: `Missing environment variables: ${missingVars.join(', ')}`,
      responseTime: Date.now() - start,
    };
  }

  return {
    name: 'environment',
    status: 'ok',
    responseTime: Date.now() - start,
  };
}

export async function GET(request: NextRequest) {
  const headersList = await headers();
  const requestId = headersList.get('x-request-id') || crypto.randomUUID();

  try {
    const [databaseCheck, claudeCheck, envCheck] = await Promise.all([
      checkDatabase(),
      checkClaudeAPI(),
      checkEnvironment(),
    ]);

    const checks = [databaseCheck, claudeCheck, envCheck];
    const allHealthy = checks.every((check) => check.status === 'ok');

    const response = {
      status: allHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.NEXT_PUBLIC_APP_VERSION || process.env.npm_package_version || 'unknown',
      commit: process.env.NEXT_PUBLIC_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || 'unknown',
      branch: process.env.NEXT_PUBLIC_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || 'unknown',
      buildTime: process.env.NEXT_PUBLIC_BUILD_TIME || new Date().toISOString(),
      requestId,
      checks,
      metadata: {
        region: process.env.VERCEL_REGION || 'unknown',
        runtime: 'nodejs',
        nodeVersion: process.version,
        totalResponseTime: checks.reduce((sum, check) => sum + (check.responseTime || 0), 0),
      },
    };

    return NextResponse.json(response, {
      status: allHealthy ? 200 : 503,
      headers: {
        'X-Request-ID': requestId,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Health-Status': allHealthy ? 'healthy' : 'degraded',
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        checks: [],
      },
      {
        status: 500,
        headers: {
          'X-Request-ID': requestId,
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Health-Status': 'error',
        },
      }
    );
  }
}

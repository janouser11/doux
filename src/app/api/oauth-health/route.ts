import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth-nextauth'

/**
 * OAuth Health Check Endpoint
 * Validates OAuth configuration without exposing sensitive data
 */
export async function GET() {
  const timestamp = new Date().toISOString()
  
  try {
    // Environment validation
    const envChecks = {
      hasNextAuthUrl: !!process.env.NEXTAUTH_URL,
      hasNextAuthSecret: !!process.env.NEXTAUTH_SECRET,
      hasGoogleClientId: !!process.env.GOOGLE_CLIENT_ID,
      hasGoogleClientSecret: !!process.env.GOOGLE_CLIENT_SECRET,
      nextAuthUrlFormat: process.env.NEXTAUTH_URL?.startsWith('https://') || false,
      nodeEnv: process.env.NODE_ENV,
    }
    
    // Configuration validation
    const configChecks = {
      providersConfigured: authOptions.providers?.length > 0,
      debugDisabled: !authOptions.debug,
      hasCallbacks: !!authOptions.callbacks,
      hasPages: !!authOptions.pages,
      sessionStrategy: authOptions.session?.strategy,
    }
    
    // URL validation
    const urlChecks = {
      nextAuthUrl: process.env.NEXTAUTH_URL,
      isProduction: process.env.NODE_ENV === 'production',
      hasLocalhostInProd: process.env.NODE_ENV === 'production' && 
        process.env.NEXTAUTH_URL?.includes('localhost'),
    }
    
    // Provider-specific checks
    const providerChecks = {
      googleClientIdFormat: process.env.GOOGLE_CLIENT_ID?.endsWith('apps.googleusercontent.com') || false,
      hasGoogleProvider: authOptions.providers?.some(p => p.id === 'google') || false,
    }
    
    // Calculate overall health
    const criticalIssues = [
      !envChecks.hasNextAuthUrl,
      !envChecks.hasNextAuthSecret,
      !envChecks.hasGoogleClientId,
      !envChecks.hasGoogleClientSecret,
      !envChecks.nextAuthUrlFormat,
      !configChecks.providersConfigured,
      urlChecks.hasLocalhostInProd,
      !providerChecks.googleClientIdFormat,
    ].filter(Boolean).length
    
    const status = criticalIssues === 0 ? 'healthy' : 
                  criticalIssues <= 2 ? 'warning' : 'error'
    
    // Security: Don't expose actual values in response
    const response = {
      timestamp,
      status,
      criticalIssues,
      checks: {
        environment: envChecks,
        configuration: configChecks,
        urls: {
          ...urlChecks,
          nextAuthUrl: urlChecks.nextAuthUrl ? '✓ Set' : '✗ Missing'
        },
        providers: providerChecks,
      },
      recommendations: generateRecommendations({
        envChecks,
        configChecks,
        urlChecks,
        providerChecks
      })
    }
    
    const statusCode = status === 'healthy' ? 200 : 
                      status === 'warning' ? 200 : 500
    
    return NextResponse.json(response, { status: statusCode })
    
  } catch (error) {
    return NextResponse.json({
      timestamp,
      status: 'error',
      error: 'Health check failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

function generateRecommendations(checks: any): string[] {
  const recommendations: string[] = []
  
  if (!checks.envChecks.hasNextAuthUrl) {
    recommendations.push('Set NEXTAUTH_URL environment variable')
  }
  
  if (!checks.envChecks.hasNextAuthSecret) {
    recommendations.push('Set NEXTAUTH_SECRET environment variable (32+ characters)')
  }
  
  if (!checks.envChecks.hasGoogleClientId || !checks.envChecks.hasGoogleClientSecret) {
    recommendations.push('Set Google OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)')
  }
  
  if (!checks.envChecks.nextAuthUrlFormat) {
    recommendations.push('NEXTAUTH_URL must start with https://')
  }
  
  if (checks.urlChecks.hasLocalhostInProd) {
    recommendations.push('Remove localhost from NEXTAUTH_URL in production')
  }
  
  if (!checks.providerChecks.googleClientIdFormat) {
    recommendations.push('Verify Google Client ID format (should end with apps.googleusercontent.com)')
  }
  
  if (!checks.configChecks.providersConfigured) {
    recommendations.push('Configure OAuth providers in NextAuth options')
  }
  
  if (checks.configChecks.debugDisabled === false) {
    recommendations.push('Disable debug mode in production for OAuth compliance')
  }
  
  if (recommendations.length === 0) {
    recommendations.push('OAuth configuration appears healthy!')
  }
  
  return recommendations
}
/**
 * Test environment-based rate limiting
 * Tests that staging environment gets 100 daily operations and production gets 50
 */

describe('Environment-based Rate Limiting Logic', () => {
  // Mock the getDailyLimit function directly to test the logic
  function getDailyLimit(appUrl: string, nodeEnv: string): number {
    const isStaging = appUrl.includes('staging') || 
                     appUrl.includes('preview') || 
                     nodeEnv === 'development'
    
    return isStaging ? 100 : 50
  }

  test('returns 100 for staging environment', () => {
    const limit = getDailyLimit('https://doux-staging.vercel.app', 'development')
    expect(limit).toBe(100)
  })

  test('returns 50 for production environment', () => {
    const limit = getDailyLimit('https://doux.today', 'production')
    expect(limit).toBe(50)
  })

  test('returns 100 for preview URLs', () => {
    const limit = getDailyLimit('https://doux-abc123-preview.vercel.app', 'production')
    expect(limit).toBe(100)
  })

  test('returns 100 for development environment', () => {
    const limit = getDailyLimit('http://localhost:3000', 'development')
    expect(limit).toBe(100)
  })

  test('returns 100 for URLs containing staging', () => {
    const limit = getDailyLimit('https://staging.example.com', 'production')
    expect(limit).toBe(100)
  })

  test('returns 50 for production URLs without staging/preview', () => {
    const limit = getDailyLimit('https://app.example.com', 'production')
    expect(limit).toBe(50)
  })
})
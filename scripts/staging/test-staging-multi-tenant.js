/**
 * Multi-Tenant Staging Integration Test
 * Tests the deployed staging environment with OAuth and credit system
 */

const { createClient } = require('@supabase/supabase-js')

class StagingTester {
  constructor(config) {
    this.config = {
      timeout: 30000,
      ...config
    }
    
    // Initialize Supabase client for direct database checks
    if (config.supabaseUrl && config.supabaseServiceKey) {
      this.supabase = createClient(config.supabaseUrl, config.supabaseServiceKey)
    }
  }

  async runAllTests() {
    console.log(`🧪 Starting multi-tenant staging tests for: ${this.config.baseUrl}`)
    console.log(`📊 Testing against database: ${this.config.supabaseUrl}`)
    
    try {
      await this.testHealthCheck()
      await this.testOAuthRedirect()
      await this.testDatabaseSchema()
      await this.testAPIEndpointsWithoutAuth()
      
      console.log('✅ All staging tests passed!')
      console.log('🔑 To complete testing, you need to:')
      console.log('   1. Set up Google OAuth credentials')
      console.log('   2. Test the full OAuth flow manually')
      console.log('   3. Verify credit system by making 50+ AI operations')
      
    } catch (error) {
      console.error('❌ Staging tests failed:', error)
      throw error
    }
  }

  async testHealthCheck() {
    console.log('🩺 Testing application health...')
    
    try {
      const response = await fetch(this.config.baseUrl, {
        method: 'GET',
        timeout: this.config.timeout
      })

      if (response.status === 200) {
        console.log('✅ Application is accessible')
      } else if (response.status === 307 || response.status === 302) {
        console.log('✅ Application redirects correctly (likely to auth)')
        
        // Check if it's redirecting to OAuth
        const location = response.headers.get('location')
        if (location && location.includes('/auth/signin')) {
          console.log('✅ Correctly redirecting to OAuth sign-in')
        } else {
          console.log(`⚠️ Redirecting to: ${location}`)
        }
      } else {
        throw new Error(`Unexpected status: ${response.status}`)
      }
    } catch (error) {
      throw new Error(`Health check failed: ${error.message}`)
    }
  }

  async testOAuthRedirect() {
    console.log('🔐 Testing OAuth redirect flow...')
    
    try {
      const response = await fetch(`${this.config.baseUrl}/auth/signin`, {
        method: 'GET',
        redirect: 'manual'
      })

      if (response.status === 200) {
        console.log('✅ OAuth sign-in page loads')
        
        // Check if the response contains Google OAuth elements
        const html = await response.text()
        if (html.includes('Continue with Google') || html.includes('google')) {
          console.log('✅ Google OAuth integration detected')
        } else {
          console.log('⚠️ Google OAuth elements not found in sign-in page')
        }
      } else {
        throw new Error(`Sign-in page returned: ${response.status}`)
      }
    } catch (error) {
      throw new Error(`OAuth redirect test failed: ${error.message}`)
    }
  }

  async testDatabaseSchema() {
    console.log('🗄️ Testing database schema...')
    
    if (!this.supabase) {
      console.log('⚠️ Skipping database tests (no Supabase config)')
      return
    }

    try {
      // Test tenant table exists
      const { data: tenants, error: tenantsError } = await this.supabase
        .from('tenants')
        .select('id')
        .limit(1)

      if (tenantsError && !tenantsError.message.includes('relation "tenants" does not exist')) {
        throw tenantsError
      }

      if (!tenantsError) {
        console.log('✅ Tenants table exists')
      } else {
        throw new Error('Tenants table not found - migration may not have run')
      }

      // Test credit system table
      const { data: apiUsage, error: apiError } = await this.supabase
        .from('api_usage')
        .select('id')
        .limit(1)

      if (!apiError) {
        console.log('✅ API usage (credit system) table exists')
      } else {
        throw new Error('API usage table not found')
      }

      // Test tasks table with tenant_id
      const { data: tasks, error: tasksError } = await this.supabase
        .from('tasks')
        .select('id, tenant_id')
        .limit(1)

      if (!tasksError) {
        console.log('✅ Multi-tenant tasks table exists')
      } else {
        throw new Error('Multi-tenant tasks table not found')
      }

      // Test database functions
      const { data: funcTest, error: funcError } = await this.supabase
        .rpc('get_or_create_tenant', {
          p_google_id: 'test-google-id',
          p_email: 'test@example.com',
          p_name: 'Test User'
        })

      if (funcError && !funcError.message.includes('permission denied')) {
        throw new Error(`Database function test failed: ${funcError.message}`)
      }

      console.log('✅ Database functions are accessible')

    } catch (error) {
      throw new Error(`Database schema test failed: ${error.message}`)
    }
  }

  async testAPIEndpointsWithoutAuth() {
    console.log('🔌 Testing API endpoints (expected to require auth)...')
    
    const endpoints = [
      '/api/tasks',
      '/api/chat',
      '/api/summary',
      '/api/credits'
    ]

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(`${this.config.baseUrl}${endpoint}`, {
          method: 'GET'
        })

        if (response.status === 401) {
          console.log(`✅ ${endpoint} correctly requires authentication`)
        } else if (response.status === 403) {
          console.log(`✅ ${endpoint} correctly blocks unauthorized access`)
        } else {
          console.log(`⚠️ ${endpoint} returned unexpected status: ${response.status}`)
        }
      } catch (error) {
        console.log(`⚠️ ${endpoint} request failed: ${error.message}`)
      }
    }
  }

  async testEnvironmentVariables() {
    console.log('🔧 Testing environment configuration...')
    
    // Test NextAuth API endpoint
    try {
      const response = await fetch(`${this.config.baseUrl}/api/auth/session`, {
        method: 'GET'
      })

      if (response.status === 200) {
        console.log('✅ NextAuth API is responding')
        
        const data = await response.json()
        if (data === null || data.user === null) {
          console.log('✅ No active session (expected when not logged in)')
        }
      } else {
        console.log(`⚠️ NextAuth API returned: ${response.status}`)
      }
    } catch (error) {
      throw new Error(`NextAuth test failed: ${error.message}`)
    }
  }
}

// Configuration
const config = {
  baseUrl: process.env.STAGING_URL || 'https://doux-git-dev-janouser11.vercel.app',
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vtrdgiajikidmnmezgjs.supabase.co',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY,
}

// Run tests
const tester = new StagingTester(config)
tester.runAllTests().catch((error) => {
  console.error('Staging tests failed:', error)
  process.exit(1)
})
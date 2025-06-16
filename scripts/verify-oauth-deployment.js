#!/usr/bin/env node

/**
 * OAuth Deployment Verification Script
 * Tests OAuth configuration after deployment
 */

const https = require('https');
const { URL } = require('url');

class OAuthDeploymentVerifier {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.results = {
      timestamp: new Date().toISOString(),
      baseUrl: this.baseUrl,
      tests: {},
      overall: 'unknown'
    };
  }

  async verify() {
    console.log(`🔍 Verifying OAuth deployment at: ${this.baseUrl}\n`);

    const tests = [
      { name: 'OAuth Health Check', test: () => this.testOAuthHealth() },
      { name: 'NextAuth Providers', test: () => this.testNextAuthProviders() },
      { name: 'OAuth Sign-in Endpoint', test: () => this.testSignInEndpoint() },
      { name: 'OAuth Callback Endpoint', test: () => this.testCallbackEndpoint() },
      { name: 'SSL Certificate', test: () => this.testSSL() },
    ];

    for (const { name, test } of tests) {
      try {
        console.log(`🧪 Testing: ${name}...`);
        const result = await test();
        this.results.tests[name] = { status: 'pass', ...result };
        console.log(`✅ ${name}: PASS`);
      } catch (error) {
        this.results.tests[name] = { 
          status: 'fail', 
          error: error.message 
        };
        console.log(`❌ ${name}: FAIL - ${error.message}`);
      }
      console.log('');
    }

    this.calculateOverallStatus();
    this.printSummary();
    this.printTroubleshootingTips();
    return this.results;
  }

  async testOAuthHealth() {
    const response = await this.makeRequest('/api/oauth-health');
    const data = JSON.parse(response.body);
    
    if (response.statusCode !== 200) {
      throw new Error(`Health check failed with status ${response.statusCode}`);
    }

    if (data.status === 'error') {
      throw new Error(`Health check reports errors: ${data.criticalIssues} critical issues`);
    }

    return {
      status: data.status,
      criticalIssues: data.criticalIssues,
      recommendations: data.recommendations
    };
  }

  async testNextAuthProviders() {
    const response = await this.makeRequest('/api/auth/providers');
    const data = JSON.parse(response.body);
    
    if (response.statusCode !== 200) {
      throw new Error(`Providers endpoint returned ${response.statusCode}`);
    }

    const hasGoogle = !!data.google;
    if (!hasGoogle) {
      throw new Error('Google provider not configured');
    }

    return {
      providers: Object.keys(data),
      googleConfigured: hasGoogle
    };
  }

  async testSignInEndpoint() {
    const response = await this.makeRequest('/api/auth/signin/google', 'POST');
    
    // Should redirect to Google (302) or return HTML signin page (200)
    if (![200, 302].includes(response.statusCode)) {
      throw new Error(`Sign-in endpoint returned ${response.statusCode}`);
    }

    const isRedirect = response.statusCode === 302;
    const redirectsToGoogle = isRedirect && 
      response.headers.location?.includes('accounts.google.com');

    return {
      statusCode: response.statusCode,
      isRedirect,
      redirectsToGoogle,
      location: response.headers.location
    };
  }

  async testCallbackEndpoint() {
    // Test that callback endpoint exists (will return error without proper params)
    const response = await this.makeRequest('/api/auth/callback/google');
    
    // Should return 4xx error (missing parameters) not 5xx (server error)
    if (response.statusCode >= 500) {
      throw new Error(`Callback endpoint server error: ${response.statusCode}`);
    }

    return {
      statusCode: response.statusCode,
      endpointExists: response.statusCode < 500
    };
  }

  async testSSL() {
    if (!this.baseUrl.startsWith('https://')) {
      throw new Error('Not using HTTPS');
    }

    const url = new URL(this.baseUrl);
    
    return new Promise((resolve, reject) => {
      const req = https.request({
        hostname: url.hostname,
        port: 443,
        path: '/',
        method: 'HEAD'
      }, (res) => {
        resolve({
          secure: true,
          statusCode: res.statusCode
        });
      });

      req.on('error', (error) => {
        reject(new Error(`SSL connection failed: ${error.message}`));
      });

      req.setTimeout(5000, () => {
        req.destroy();
        reject(new Error('SSL connection timeout'));
      });

      req.end();
    });
  }

  async makeRequest(path, method = 'GET') {
    const url = new URL(path, this.baseUrl);
    
    return new Promise((resolve, reject) => {
      const options = {
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + url.search,
        method,
        headers: {
          'User-Agent': 'OAuth-Deployment-Verifier/1.0'
        }
      };

      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body
          });
        });
      });

      req.on('error', reject);
      req.setTimeout(10000, () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      req.end();
    });
  }

  calculateOverallStatus() {
    const testResults = Object.values(this.results.tests);
    const failures = testResults.filter(t => t.status === 'fail').length;
    
    if (failures === 0) {
      this.results.overall = 'success';
    } else if (failures <= 2) {
      this.results.overall = 'warning';
    } else {
      this.results.overall = 'failure';
    }
  }

  printSummary() {
    console.log('='.repeat(60));
    console.log('📊 OAUTH DEPLOYMENT VERIFICATION SUMMARY');
    console.log('='.repeat(60));
    
    const testResults = Object.values(this.results.tests);
    const passes = testResults.filter(t => t.status === 'pass').length;
    const failures = testResults.filter(t => t.status === 'fail').length;
    
    console.log(`✅ Passed: ${passes}`);
    console.log(`❌ Failed: ${failures}`);
    console.log(`🎯 Overall: ${this.results.overall.toUpperCase()}`);
    
    if (failures > 0) {
      console.log('\n🔧 Failed Tests:');
      Object.entries(this.results.tests).forEach(([name, result]) => {
        if (result.status === 'fail') {
          console.log(`  • ${name}: ${result.error}`);
        }
      });
    }

    console.log(`\n🔗 Test completed for: ${this.baseUrl}`);
    console.log(`📅 Timestamp: ${this.results.timestamp}`);
    
    if (this.results.overall === 'success') {
      console.log('\n🎉 OAuth deployment verification passed!');
    } else {
      console.log('\n⚠️  OAuth deployment has issues that need attention.');
    }
  }

  printTroubleshootingTips() {
    const failedTests = Object.entries(this.results.tests)
      .filter(([_, result]) => result.status === 'fail');
    
    if (failedTests.length > 0) {
      console.log('\n🔧 COMMON OAUTH ISSUES & SOLUTIONS:');
      console.log('=' .repeat(60));
      
      // Check for specific error patterns
      const oauthHealthFailed = failedTests.find(([name]) => name === 'OAuth Health Check');
      const signInFailed = failedTests.find(([name]) => name === 'OAuth Sign-in Endpoint');
      
      if (oauthHealthFailed) {
        console.log('🚨 OAuth Health Check Failed:');
        console.log('   • Check if /api/oauth-health is blocked by middleware');
        console.log('   • Verify endpoint is deployed and accessible');
        console.log('');
      }
      
      if (signInFailed) {
        console.log('🚨 OAuth Sign-in Failed (HTTP 400):');
        console.log('   • MOST COMMON: Environment variables have trailing newlines/whitespace');
        console.log('   • Check Vercel dashboard - remove \\n, \\r, spaces from env vars');
        console.log('   • Verify GOOGLE_CLIENT_ID exactly matches Google Console');
        console.log('   • Ensure GOOGLE_CLIENT_SECRET is not placeholder value');
        console.log('   • Check NEXTAUTH_URL matches deployment domain exactly');
        console.log('');
      }
      
      console.log('💡 General Troubleshooting:');
      console.log('   1. Remove trailing newlines from ALL Vercel environment variables');
      console.log('   2. Verify Google OAuth app has correct redirect URIs');
      console.log('   3. Check Supabase database connectivity');
      console.log('   4. Ensure NEXTAUTH_SECRET is 32+ characters');
      console.log('   5. Verify all env vars are set for Production environment');
      console.log('');
    }
  }
}

// CLI Interface
if (require.main === module) {
  const baseUrl = process.argv[2];
  
  if (!baseUrl) {
    console.log('Usage: node verify-oauth-deployment.js <base-url>');
    console.log('Example: node verify-oauth-deployment.js https://doux.today');
    process.exit(1);
  }

  const verifier = new OAuthDeploymentVerifier(baseUrl);
  verifier.verify()
    .then((results) => {
      process.exit(results.overall === 'success' ? 0 : 1);
    })
    .catch((error) => {
      console.error('❌ Verification failed:', error.message);
      process.exit(1);
    });
}

module.exports = OAuthDeploymentVerifier;
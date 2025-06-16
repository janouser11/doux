#!/usr/bin/env node

/**
 * OAuth Doctor - Interactive Diagnostic CLI Tool
 * Systematically diagnoses OAuth configuration issues
 */

const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

class OAuthDoctor {
  constructor() {
    this.results = {
      timestamp: new Date().toISOString(),
      platform: null,
      environment: null,
      provider: null,
      issues: [],
      recommendations: [],
      tests: {}
    };
  }

  async question(prompt) {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  }

  log(message, type = 'info') {
    const colors = {
      info: '\x1b[36m',
      success: '\x1b[32m',
      warning: '\x1b[33m',
      error: '\x1b[31m',
      reset: '\x1b[0m'
    };
    console.log(`${colors[type]}${message}${colors.reset}`);
  }

  async diagnose() {
    this.log('🔍 OAuth Doctor - Starting Diagnosis\n', 'info');

    // 1. Environment Detection
    await this.detectEnvironment();

    // 2. Configuration Analysis
    await this.analyzeConfiguration();

    // 3. Provider Validation
    await this.validateProvider();

    // 4. URL Validation
    await this.validateUrls();

    // 5. Environment Variable Check
    await this.checkEnvironmentVariables();

    // 6. Generate Report
    await this.generateReport();

    rl.close();
  }

  async detectEnvironment() {
    this.log('🌍 Environment Detection', 'info');
    
    const platform = await this.question('Platform (vercel/netlify/railway/local): ');
    const environment = await this.question('Environment (production/preview/development): ');
    const provider = await this.question('OAuth Provider (google/github/auth0): ');

    this.results.platform = platform;
    this.results.environment = environment;
    this.results.provider = provider;

    this.log(`✅ Detected: ${platform} ${environment} with ${provider}`, 'success');
  }

  async analyzeConfiguration() {
    this.log('\n🔧 Configuration Analysis', 'info');

    // Check for NextAuth configuration
    try {
      const authConfigPath = path.join(process.cwd(), 'src/lib/auth-nextauth.ts');
      if (fs.existsSync(authConfigPath)) {
        const content = fs.readFileSync(authConfigPath, 'utf8');
        
        // Check for common issues
        if (content.includes('localhost')) {
          this.results.issues.push('❌ Localhost URLs found in NextAuth config');
          this.results.recommendations.push('Remove localhost URLs from production config');
        }

        if (content.includes('debug: true')) {
          this.results.issues.push('❌ Debug mode enabled in production');
          this.results.recommendations.push('Disable debug mode for production compliance');
        }

        if (!content.includes('prompt: "consent"')) {
          this.results.issues.push('⚠️  Missing consent prompt parameter');
          this.results.recommendations.push('Add prompt: "consent" for Google OAuth compliance');
        }

        this.log('✅ NextAuth configuration found and analyzed', 'success');
      } else {
        this.results.issues.push('❌ NextAuth configuration file not found');
      }
    } catch (error) {
      this.results.issues.push(`❌ Error reading NextAuth config: ${error.message}`);
    }
  }

  async validateProvider() {
    this.log('\n🔑 Provider Validation', 'info');

    if (this.results.provider === 'google') {
      await this.validateGoogleOAuth();
    }
  }

  async validateGoogleOAuth() {
    const clientId = await this.question('Google Client ID (first 20 chars): ');
    const redirectUri = await this.question('Expected redirect URI: ');
    
    // Validate Client ID format
    if (!clientId.includes('apps.googleusercontent.com')) {
      this.results.issues.push('❌ Invalid Google Client ID format');
      this.results.recommendations.push('Verify Client ID from Google Cloud Console');
    }

    // Check redirect URI format
    if (!redirectUri.startsWith('https://')) {
      this.results.issues.push('❌ Redirect URI must use HTTPS');
      this.results.recommendations.push('Update redirect URI to use HTTPS');
    }

    if (!redirectUri.includes('/api/auth/callback/google')) {
      this.results.issues.push('❌ Invalid NextAuth callback path');
      this.results.recommendations.push('Redirect URI should end with /api/auth/callback/google');
    }

    this.results.tests.googleValidation = {
      clientIdFormat: clientId.includes('apps.googleusercontent.com'),
      redirectUriHttps: redirectUri.startsWith('https://'),
      callbackPath: redirectUri.includes('/api/auth/callback/google')
    };
  }

  async validateUrls() {
    this.log('\n🌐 URL Validation', 'info');

    const nextAuthUrl = await this.question('NEXTAUTH_URL value: ');
    const actualDomain = await this.question('Actual deployment domain: ');

    if (nextAuthUrl !== actualDomain) {
      this.results.issues.push('❌ NEXTAUTH_URL mismatch with deployment domain');
      this.results.recommendations.push(`Update NEXTAUTH_URL to: ${actualDomain}`);
    }

    if (nextAuthUrl.includes('localhost') && this.results.environment === 'production') {
      this.results.issues.push('❌ Localhost URL in production environment');
      this.results.recommendations.push('Update NEXTAUTH_URL to production domain');
    }

    this.results.tests.urlValidation = {
      nextAuthUrlMatch: nextAuthUrl === actualDomain,
      noLocalhostInProd: !(nextAuthUrl.includes('localhost') && this.results.environment === 'production')
    };
  }

  async checkEnvironmentVariables() {
    this.log('\n📋 Environment Variables Check', 'info');

    const requiredVars = [
      'NEXTAUTH_URL',
      'NEXTAUTH_SECRET',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET'
    ];

    const present = await this.question(`Which env vars are present? (${requiredVars.join(', ')}): `);
    const presentVars = present.split(',').map(v => v.trim());

    const missing = requiredVars.filter(v => !presentVars.includes(v));
    
    if (missing.length > 0) {
      this.results.issues.push(`❌ Missing environment variables: ${missing.join(', ')}`);
      this.results.recommendations.push(`Add missing environment variables: ${missing.join(', ')}`);
    }

    this.results.tests.environmentVariables = {
      allPresent: missing.length === 0,
      missing: missing
    };
  }

  async generateReport() {
    this.log('\n📊 Diagnosis Report', 'info');
    this.log('='.repeat(50), 'info');

    // Summary
    const issueCount = this.results.issues.length;
    if (issueCount === 0) {
      this.log('✅ No issues found! OAuth should be working.', 'success');
    } else {
      this.log(`❌ Found ${issueCount} issue(s) that need attention:`, 'warning');
    }

    // Issues
    if (this.results.issues.length > 0) {
      this.log('\n🚨 Issues Found:', 'error');
      this.results.issues.forEach(issue => {
        console.log(`  ${issue}`);
      });
    }

    // Recommendations
    if (this.results.recommendations.length > 0) {
      this.log('\n💡 Recommendations:', 'warning');
      this.results.recommendations.forEach((rec, index) => {
        console.log(`  ${index + 1}. ${rec}`);
      });
    }

    // Platform-specific fixes
    this.log('\n🔧 Platform-Specific Actions:', 'info');
    this.generatePlatformActions();

    // Save results
    await this.saveResults();
  }

  generatePlatformActions() {
    const { platform, environment } = this.results;

    if (platform === 'vercel') {
      console.log('  • Update environment variables: `vercel env add VARIABLE_NAME ${environment}`');
      console.log('  • Redeploy: `vercel --prod=false` (preview) or merge to main (production)');
      
      if (environment === 'preview') {
        console.log('  • Check Vercel Protection settings in dashboard');
        console.log('  • Consider using Protection Bypass for automation');
      }
    }

    if (this.results.provider === 'google') {
      console.log('  • Verify OAuth consent screen is published (not in testing)');
      console.log('  • Check authorized domains include your deployment domain');
      console.log('  • Ensure redirect URIs exactly match your callback URLs');
    }
  }

  async saveResults() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `oauth-diagnosis-${timestamp}.json`;
    const filepath = path.join(process.cwd(), 'logs', filename);

    // Create logs directory if it doesn't exist
    const logsDir = path.join(process.cwd(), 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    fs.writeFileSync(filepath, JSON.stringify(this.results, null, 2));
    this.log(`\n💾 Diagnosis saved to: ${filepath}`, 'success');

    // Also save to gitignored debug file for immediate reference
    const debugPath = path.join(process.cwd(), '.oauth-debug.json');
    fs.writeFileSync(debugPath, JSON.stringify(this.results, null, 2));
  }
}

// CLI Runner
if (require.main === module) {
  const doctor = new OAuthDoctor();
  doctor.diagnose().catch(console.error);
}

module.exports = OAuthDoctor;
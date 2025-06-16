#!/usr/bin/env node

/**
 * OAuth Configuration Generator
 * Creates platform-specific configurations and validation scripts
 */

const fs = require('fs');
const path = require('path');

class OAuthConfigGenerator {
  constructor() {
    this.templates = {
      vercel: this.vercelTemplate,
      netlify: this.netlifyTemplate,
      railway: this.railwayTemplate,
      google: this.googleSetupTemplate,
      github: this.githubSetupTemplate
    };
  }

  generate(platform, provider, options = {}) {
    const config = this.templates[platform]?.(provider, options);
    if (!config) {
      throw new Error(`Unsupported platform: ${platform}`);
    }
    return config;
  }

  vercelTemplate(provider, options) {
    const { environment = 'preview', domain, clientId, clientSecret } = options;
    
    return {
      envCommands: [
        `# Set OAuth environment variables for Vercel ${environment}`,
        `vercel env add NEXTAUTH_URL ${environment} # Value: ${domain}`,
        `vercel env add NEXTAUTH_SECRET ${environment} # Value: [generate-32-char-secret]`,
        `vercel env add GOOGLE_CLIENT_ID ${environment} # Value: ${clientId || '[your-client-id]'}`,
        `vercel env add GOOGLE_CLIENT_SECRET ${environment} # Value: ${clientSecret || '[your-client-secret]'}`,
        '',
        '# For staging with Vercel Protection:',
        `vercel env add VERCEL_PROTECTION_BYPASS ${environment} # Value: [your-bypass-secret]`,
        '',
        '# Deploy after setting env vars:',
        environment === 'production' ? 'git push origin main' : 'vercel --prod=false'
      ].join('\n'),
      
      validation: this.vercelValidationScript(environment),
      
      nextAuthConfig: this.nextAuthConfigTemplate(provider, { 
        domain,
        vercelProtection: environment === 'preview' 
      })
    };
  }

  netlifyTemplate(provider, options) {
    const { domain, clientId, clientSecret } = options;
    
    return {
      envFile: [
        '# Netlify Environment Variables',
        `NEXTAUTH_URL=${domain}`,
        'NEXTAUTH_SECRET=[generate-32-char-secret]',
        `GOOGLE_CLIENT_ID=${clientId || '[your-client-id]'}`,
        `GOOGLE_CLIENT_SECRET=${clientSecret || '[your-client-secret]'}`
      ].join('\n'),
      
      validation: this.netlifyValidationScript(),
      nextAuthConfig: this.nextAuthConfigTemplate(provider, { domain })
    };
  }

  railwayTemplate(provider, options) {
    const { domain, clientId, clientSecret } = options;
    
    return {
      envCommands: [
        '# Railway CLI commands',
        `railway variables set NEXTAUTH_URL=${domain}`,
        'railway variables set NEXTAUTH_SECRET=[generate-32-char-secret]',
        `railway variables set GOOGLE_CLIENT_ID=${clientId || '[your-client-id]'}`,
        `railway variables set GOOGLE_CLIENT_SECRET=${clientSecret || '[your-client-secret]'}`
      ].join('\n'),
      
      validation: this.railwayValidationScript(),
      nextAuthConfig: this.nextAuthConfigTemplate(provider, { domain })
    };
  }

  nextAuthConfigTemplate(provider, options = {}) {
    const { domain, vercelProtection = false } = options;
    
    if (provider === 'google') {
      return `import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
          scope: "openid email profile"
        }
      }
    }),
  ],
  
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  
  callbacks: {
    async signIn({ user, account, profile }) {
      // Add your sign-in logic here
      return true;
    },
    
    async jwt({ token, user, account }) {
      // Add your JWT logic here
      return token;
    },
    
    async session({ session, token }) {
      // Add your session logic here
      return session;
    },
  },
  
  debug: false, // Always false for production compliance
}`;
    }
    
    return '// NextAuth configuration template not available for this provider';
  }

  vercelValidationScript(environment) {
    return `#!/bin/bash
# Vercel OAuth Validation Script

echo "🔍 Validating Vercel OAuth Configuration..."

# Check environment variables
echo "📋 Checking environment variables..."
vercel env ls ${environment} | grep -E "(NEXTAUTH_URL|NEXTAUTH_SECRET|GOOGLE_CLIENT)"

# Test deployment
echo "🚀 Testing deployment..."
if [ "${environment}" = "production" ]; then
  echo "Production URL: Check https://[your-domain]/api/auth/providers"
else
  echo "Preview URL: Check deployment URL/api/auth/providers"
fi

# Validate OAuth endpoints
echo "🔗 OAuth endpoint checks:"
echo "- NextAuth providers endpoint should return Google provider"
echo "- Sign-in endpoint should redirect to Google"
echo "- Callback endpoint should handle Google response"

echo "✅ Validation complete. Check the URLs above manually."`;
  }

  netlifyValidationScript() {
    return `#!/bin/bash
# Netlify OAuth Validation Script

echo "🔍 Validating Netlify OAuth Configuration..."

# Check environment variables
echo "📋 Environment variables should be set in Netlify dashboard"
echo "- NEXTAUTH_URL"
echo "- NEXTAUTH_SECRET" 
echo "- GOOGLE_CLIENT_ID"
echo "- GOOGLE_CLIENT_SECRET"

# Test deployment
echo "🚀 Test deployment: netlify deploy --prod"
echo "🔗 Check: https://[your-site].netlify.app/api/auth/providers"

echo "✅ Manual validation required in Netlify dashboard."`;
  }

  railwayValidationScript() {
    return `#!/bin/bash
# Railway OAuth Validation Script

echo "🔍 Validating Railway OAuth Configuration..."

# Check environment variables
echo "📋 Checking environment variables..."
railway variables

# Test deployment
echo "🚀 Testing deployment..."
railway deploy

echo "🔗 Check: https://[your-app].railway.app/api/auth/providers"
echo "✅ Validation complete."`;
  }

  googleSetupTemplate(options = {}) {
    const { domain, environment = 'production' } = options;
    
    return {
      instructions: `# Google OAuth Setup Instructions

## 1. Google Cloud Console Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client IDs"

## 2. OAuth Client Configuration

**Application Type**: Web application
**Name**: Doux Task Manager (${environment})

**Authorized JavaScript origins**:
- ${domain}

**Authorized redirect URIs**:
- ${domain}/api/auth/callback/google

## 3. OAuth Consent Screen

1. Go to "OAuth consent screen"
2. Choose "External" user type
3. Fill in application information:
   - App name: Doux Task Manager
   - User support email: [your-email]
   - Developer contact: [your-email]
4. Add scopes: email, profile, openid
5. Publish the app (move from testing to production)

## 4. Domain Verification

- Add ${domain} to authorized domains
- Verify domain ownership if required

## 5. Compliance Checklist

- [ ] OAuth consent screen published
- [ ] Privacy policy URL added
- [ ] Terms of service URL added
- [ ] App verification completed (if required)
- [ ] Scopes minimal and justified

## 6. Security Notes

- Keep client secret secure
- Use HTTPS only
- Implement proper CSRF protection
- Regular security audits`,

      validation: `#!/bin/bash
# Google OAuth Validation

echo "🔍 Validating Google OAuth Setup..."

# Test OAuth discovery
echo "📋 Testing OAuth endpoints..."
curl -s "https://accounts.google.com/.well-known/openid_configuration" | jq .

# Check client ID format
echo "🔑 Client ID should end with: apps.googleusercontent.com"

# Test authorization URL
echo "🔗 Test authorization URL manually:"
echo "https://accounts.google.com/oauth/authorize?client_id=[CLIENT_ID]&redirect_uri=${domain}/api/auth/callback/google&response_type=code&scope=openid%20email%20profile"

echo "✅ Manual testing required in browser."`
    };
  }

  saveToFile(content, filename) {
    const filepath = path.join(process.cwd(), 'scripts', filename);
    fs.writeFileSync(filepath, content);
    console.log(`✅ Generated: ${filepath}`);
  }

  generateAll(platform, provider, options) {
    const config = this.generate(platform, provider, options);
    
    // Save environment setup
    if (config.envCommands) {
      this.saveToFile(config.envCommands, `${platform}-${provider}-env-setup.sh`);
    }
    
    if (config.envFile) {
      this.saveToFile(config.envFile, `${platform}-${provider}.env`);
    }
    
    // Save validation script
    if (config.validation) {
      this.saveToFile(config.validation, `validate-${platform}-${provider}.sh`);
    }
    
    // Save NextAuth config
    if (config.nextAuthConfig) {
      this.saveToFile(config.nextAuthConfig, `nextauth-${provider}-config.ts`);
    }
    
    return config;
  }
}

// CLI Interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const [platform, provider, ...optionArgs] = args;
  
  if (!platform || !provider) {
    console.log('Usage: node oauth-config-generator.js <platform> <provider> [options]');
    console.log('Platforms: vercel, netlify, railway');
    console.log('Providers: google, github');
    console.log('Example: node oauth-config-generator.js vercel google --domain=https://doux.today');
    process.exit(1);
  }
  
  // Parse options
  const options = {};
  optionArgs.forEach(arg => {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      options[key] = value;
    }
  });
  
  const generator = new OAuthConfigGenerator();
  
  try {
    generator.generateAll(platform, provider, options);
    console.log(`🎉 Generated ${platform} ${provider} OAuth configuration files`);
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    process.exit(1);
  }
}

module.exports = OAuthConfigGenerator;
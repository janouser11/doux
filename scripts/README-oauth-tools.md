# OAuth Troubleshooting Tools

This directory contains comprehensive OAuth troubleshooting and configuration tools for the Doux project.

## Quick Start

### 🩺 Diagnose Current Issue
```bash
npm run oauth:doctor
```
Interactive diagnostic tool that walks you through systematic OAuth troubleshooting.

### 🔍 Verify Deployment
```bash
npm run oauth:verify https://doux.today
npm run oauth:verify https://doux-git-dev-janouser11s-projects.vercel.app
```
Tests OAuth configuration on deployed environments.

### 💚 Check Health
```bash
npm run oauth:health
# Or for staging:
curl -s https://doux-git-dev-janouser11s-projects.vercel.app/api/oauth-health | jq
```
Quick health check of OAuth configuration.

## Tools Overview

### 1. OAuth Doctor (`oauth-doctor.js`)
**Purpose**: Interactive diagnostic CLI for systematic OAuth troubleshooting
**Usage**: `node scripts/oauth-doctor.js`
**Features**:
- Environment detection (Vercel/Netlify/Railway)
- Configuration analysis
- Provider validation (Google/GitHub)
- URL matching verification
- Saves diagnostic results for reference

### 2. Config Generator (`oauth-config-generator.js`)
**Purpose**: Generates platform-specific OAuth configurations
**Usage**: 
```bash
node scripts/oauth-config-generator.js vercel google --domain=https://doux.today
node scripts/oauth-config-generator.js netlify google --domain=https://app.netlify.app
```
**Generates**:
- Environment variable setup scripts
- NextAuth configuration templates
- Validation scripts
- Provider setup instructions

### 3. Deployment Verifier (`verify-oauth-deployment.js`)
**Purpose**: Tests OAuth configuration after deployment
**Usage**: `node scripts/verify-oauth-deployment.js https://doux.today`
**Tests**:
- OAuth health endpoint
- NextAuth providers endpoint
- Sign-in flow
- Callback handling
- SSL certificate

### 4. OAuth Health Endpoint (`/api/oauth-health`)
**Purpose**: Runtime validation of OAuth configuration
**Features**:
- Environment variable validation
- Configuration checks
- Provider verification
- Security compliance
- Actionable recommendations

## Common Workflows

### 🚨 OAuth Not Working
1. Run OAuth Doctor: `npm run oauth:doctor`
2. Follow recommendations from diagnostic
3. Verify fix: `npm run oauth:verify [your-url]`
4. Check health: `npm run oauth:health`

### 🚀 New Environment Setup
1. Generate config: `npm run oauth:config vercel google --domain=[your-domain]`
2. Apply environment variables from generated script
3. Deploy changes
4. Verify: `npm run oauth:verify [your-url]`

### 🔧 Troubleshooting Staging
1. Check Vercel Protection settings
2. Use Protection Bypass configuration
3. Verify redirect URIs include bypass parameters
4. Test with OAuth Doctor

### 📋 Pre-Deployment Checklist
1. Run `npm run oauth:doctor` locally
2. Generate configs for target environment
3. Validate environment variables
4. Test OAuth flow
5. Post-deployment verification

## Environment-Specific Notes

### Vercel
- Use `vercel env add` for environment variables
- Preview environments may need Protection Bypass
- Git-based preview URLs are static

### Google OAuth
- Consent screen must be published for production
- Redirect URIs must exactly match (including parameters)
- Client ID format: `***.apps.googleusercontent.com`

### NextAuth.js
- NEXTAUTH_URL must match deployment domain
- Disable debug in production
- Use proper authorization parameters for compliance

## File Structure

```
scripts/
├── oauth-doctor.js              # Interactive diagnostic tool
├── oauth-config-generator.js    # Platform config generator
├── verify-oauth-deployment.js   # Deployment verification
├── README-oauth-tools.md        # This file
└── generated/                   # Generated configs (git-ignored)
    ├── vercel-google-env-setup.sh
    ├── validate-vercel-google.sh
    └── nextauth-google-config.ts

src/app/api/
├── oauth-health/               # Health check endpoint
└── debug-env/                  # Environment debug endpoint

docs/
└── oauth-troubleshooting.md    # Knowledge base

logs/
└── oauth-diagnosis-*.json      # Diagnostic results
```

## Integration with CI/CD

Add to your deployment pipeline:

```yaml
# .github/workflows/deploy.yml
- name: Verify OAuth Configuration
  run: npm run oauth:verify ${{ env.DEPLOYMENT_URL }}
```

## Team Usage

### New Team Members
1. Read `docs/oauth-troubleshooting.md`
2. Run `npm run oauth:doctor` to understand current setup
3. Use config generator for local development

### Production Issues
1. Check `npm run oauth:health` first
2. Use deployment verifier for systematic testing
3. Save diagnostic results to version control
4. Update knowledge base with learnings

## Security Notes

- Never commit actual OAuth secrets
- Use environment variables for all credentials
- Generated configs contain placeholders only
- Health endpoints don't expose sensitive data
- Diagnostic results may contain URLs (review before committing)

## Future Enhancements

- [ ] Automated testing integration
- [ ] Slack/Discord webhook notifications
- [ ] OAuth metrics dashboard
- [ ] Multi-provider configuration
- [ ] Database migration helpers
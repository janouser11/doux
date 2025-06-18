# Staging Environment Setup Guide

## Overview

This guide explains how to properly configure the staging environment to use separate resources from production.

## Current Issue

The staging environment is currently using the production database, which is dangerous and should be fixed immediately.

## Setup Steps

### 1. Create a Separate Staging Database

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Create a new project named `doux-staging`
3. Copy the database credentials:
   - Project URL
   - Anon Key
   - Service Role Key

### 2. Configure Vercel Environment Variables

1. Go to your [Vercel Project Settings](https://vercel.com/dashboard)
2. Navigate to Settings → Environment Variables
3. Add the following variables for the **Preview** environment only:

```bash
# Staging Database (separate from production)
NEXT_PUBLIC_SUPABASE_URL=https://[staging-project-id].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[staging-anon-key]
SUPABASE_SERVICE_KEY=[staging-service-role-key]

# Claude API (same key is fine, but monitor usage)
CLAUDE_API_KEY=sk-ant-[your-key]

# Staging-specific settings
NEXT_PUBLIC_APP_URL=https://doux-staging.vercel.app
NODE_ENV=staging

# NextAuth.js for Staging
NEXTAUTH_URL=https://doux-staging.vercel.app
NEXTAUTH_SECRET=[your-secret-key]

# Google OAuth (same client supports both environments)
GOOGLE_CLIENT_ID=783838980025-cpellr9ho354tgivu29qqbua3r5fsrrf.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=[your-google-client-secret]

# Optional: Different rate limits for staging
RATE_LIMIT_REQUESTS=200
RATE_LIMIT_WINDOW_MS=60000

# Optional: Enable debug features
DEBUG_MODE=true
ENABLE_API_LOGS=true
```

### 3. Run Database Migration on Staging

1. Copy `database.sql` to your staging Supabase SQL editor
2. Run the migration to create tables and indexes
3. Verify tables are created correctly

### 4. Update Google OAuth Settings

Your Google OAuth client already supports both production and staging:

**Authorized JavaScript origins:**
- https://doux.today
- https://doux-staging.vercel.app

**Authorized redirect URIs:**
- https://doux.today/api/auth/callback/google
- https://doux-staging.vercel.app/api/auth/callback/google

No changes needed here.

### 5. Verify Deployment

After setting up environment variables:

1. Trigger a new deployment to staging
2. Check the deployment logs for correct database connection
3. Test authentication and basic functionality
4. Verify data is going to staging database, not production

## Environment Variable Scopes in Vercel

- **Production**: Applied to `doux.today` (main branch deployments)
- **Preview**: Applied to preview deployments including `doux-staging.vercel.app` (dev branch)
- **Development**: Used for local development

Make sure to set the staging variables in the **Preview** scope only.

## Monitoring

1. Set up separate Supabase alerts for staging
2. Monitor API usage separately
3. Use different error tracking for staging vs production

## Security Notes

- Never share database credentials between environments
- Use different NextAuth secrets for each environment
- Consider using different Claude API keys to track usage
- Regularly audit environment variable access

## Testing the Setup

After configuration:

```bash
# Deploy to staging
git checkout dev
git push origin dev

# Monitor deployment
gh run watch

# Test staging URL
curl https://doux-staging.vercel.app/api/oauth-health
```

## Troubleshooting

If staging is still using production database:

1. Check Vercel environment variables are set for "Preview" environment
2. Verify deployment is using `--env preview` flag
3. Check build logs for which database URL is being used
4. Clear Vercel cache and redeploy
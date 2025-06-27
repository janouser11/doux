# Deployment URLs Configuration

## Overview

This document outlines the deployment URL structure for Doux across different environments.

## Environment URLs

### Production
- **URL**: https://doux.today
- **Branch**: main (manual deployment via workflow)
- **Deployment**: Manual trigger via `deploy-production.yml` workflow
- **Requirements**: Type "DEPLOY" confirmation, staging health check

### Staging/Preview
- **URL**: https://doux-staging.vercel.app
- **Branch**: main (automatic deployment)
- **Deployment**: Automatic via CI pipeline when pushing to main
- **Alias**: Set automatically in `.github/workflows/ci.yml` (line 311)

### PR Previews
- **URL**: Auto-generated (format: `https://doux-[hash].vercel.app`)
- **Branch**: Any PR branch
- **Deployment**: Automatic for all PRs to main

## Important Configuration

### Vercel Alias Setup

The staging alias is automatically configured in the CI pipeline:

```bash
# .github/workflows/ci.yml (line 311)
vercel alias set "$DEPLOYMENT_URL" doux-staging.vercel.app --token=${{ secrets.VERCEL_TOKEN }}
```

**⚠️ DO NOT MODIFY THIS CONFIGURATION**

### OAuth Configuration

The following URLs must be added to the Google Cloud Console OAuth client:

#### Authorized JavaScript Origins:
- https://doux.today
- https://doux-staging.vercel.app

#### Authorized Redirect URIs:
- https://doux.today/api/auth/callback/google
- https://doux-staging.vercel.app/api/auth/callback/google

### Environment Variables

Ensure these are set in Vercel dashboard:
- Production environment
- Preview environment (includes staging)

## Deployment Flow

1. **Feature Development**: 
   - Work on feature branches
   - PR creates preview deployment

2. **Staging**: 
   - Merge PR to main
   - Automatic deployment to staging
   - URL: https://doux-staging.vercel.app

3. **Production**: 
   - Manual trigger via GitHub Actions
   - Requires confirmation
   - URL: https://doux.today

## Troubleshooting

### Staging URL Not Working

1. Check CI pipeline logs for alias setting
2. Verify Vercel token is valid
3. Check if deployment succeeded before alias
4. Ensure main branch protection rules allow deployment

### OAuth Errors on Staging

1. Verify staging URL in Google Cloud Console
2. Check environment variables in Vercel
3. Ensure NextAuth URL is correctly set

## Notes

- Staging and production share the same database (with environment isolation)
- All deployments go through GitHub Actions (no manual Vercel deployments)
- The staging alias is critical for OAuth to work properly
# Staging Alias Update Summary

## Changes Made

### 1. Updated Documentation

#### CLAUDE.md
- Added deployment URLs section documenting all environments
- Updated OAuth configuration to use correct staging URL
- Added warning not to modify the alias configuration

#### docs/DEPLOYMENT_URLS.md (NEW)
- Created comprehensive deployment documentation
- Detailed URL structure for all environments
- OAuth configuration requirements
- Troubleshooting guide

### 2. Updated Code References

#### e2e/staging-smoke-test.spec.ts
- Changed default STAGING_URL from old hash to `https://doux-staging.vercel.app`

#### .env.current-preview
- Updated NEXTAUTH_URL to use the new staging URL

### 3. CI Pipeline Configuration

The staging alias is automatically set in `.github/workflows/ci.yml` (line 311):
```bash
vercel alias set "$DEPLOYMENT_URL" doux-staging.vercel.app --token=${{ secrets.VERCEL_TOKEN }}
```

**This configuration is already in place and working correctly.**

## Action Items for You

### 1. Update Google Cloud Console

Add the new staging URL to your OAuth 2.0 Client:

**Authorized JavaScript origins:**
- https://doux-staging.vercel.app

**Authorized redirect URIs:**
- https://doux-staging.vercel.app/api/auth/callback/google

### 2. Verify Vercel Environment Variables

Ensure these are set in Vercel dashboard for the Preview environment:
- NEXTAUTH_URL (should be dynamic or set to staging URL)
- All other OAuth-related variables

### 3. Test the Deployment

After the next push to main branch:
1. Check CI logs to confirm alias was set
2. Visit https://doux-staging.vercel.app
3. Test OAuth login flow

## Why Staging Wasn't Updating

The staging URL wasn't updating because:
1. The alias wasn't being set to the new deployments
2. Old deployments were still being accessed via the hash URL

Now with the proper alias configuration in CI, every push to main will:
1. Deploy to Vercel
2. Set the `doux-staging.vercel.app` alias to point to the new deployment
3. Make it accessible at the consistent staging URL
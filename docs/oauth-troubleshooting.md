# OAuth Troubleshooting Guide

This document captures OAuth setup, common issues, and resolution steps for the Doux project.

## Current OAuth Configuration

### Provider Setup
- **Provider**: Google OAuth 2.0
- **Client ID**: `783838980025-cpellr9ho354tgivu29qqbua3r5fsrrf.apps.googleusercontent.com`
- **NextAuth.js**: v4 with GoogleProvider
- **Multi-tenant**: Yes (creates tenant records in Supabase)

### Environment Configuration

#### Production (`https://doux.today`)
```bash
NEXTAUTH_URL=https://doux.today
NEXTAUTH_SECRET=[secure-32-char-secret]
GOOGLE_CLIENT_ID=783838980025-cpellr9ho354tgivu29qqbua3r5fsrrf.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
```

#### Staging (`https://doux-git-dev-janouser11s-projects.vercel.app`)
```bash
NEXTAUTH_URL=https://doux-git-dev-janouser11s-projects.vercel.app
NEXTAUTH_SECRET=[secure-32-char-secret]
GOOGLE_CLIENT_ID=783838980025-cpellr9ho354tgivu29qqbua3r5fsrrf.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
VERCEL_PROTECTION_BYPASS=vbdoux2025staging6f8k9m3p7n2x4vx
```

### Google Cloud Console Configuration

#### Authorized JavaScript Origins
- `https://doux.today` (production)
- `https://doux-git-dev-janouser11s-projects.vercel.app` (staging)

#### Authorized Redirect URIs
- `https://doux.today/api/auth/callback/google` (production)
- `https://doux-git-dev-janouser11s-projects.vercel.app/api/auth/callback/google?x-vercel-protection-bypass=vbdoux2025staging6f8k9m3p7n2x4vx` (staging)

## Systematic Diagnosis Framework

### 1. Environment Validation
- [ ] Correct platform (Vercel/Netlify/Railway)
- [ ] Correct environment (production/preview/development)
- [ ] Environment variables properly set
- [ ] No localhost URLs in production

### 2. Provider Configuration
- [ ] OAuth client created and active
- [ ] Client ID/secret format validation
- [ ] Consent screen published (not testing)
- [ ] Authorized domains configured

### 3. URL Matching
- [ ] NEXTAUTH_URL matches deployment domain
- [ ] Redirect URIs exactly match callback URLs
- [ ] HTTPS enforcement (no HTTP in production)
- [ ] No trailing slashes or extra parameters

### 4. NextAuth.js Configuration
- [ ] Correct provider import and setup
- [ ] No debug mode in production
- [ ] Proper authorization parameters
- [ ] Callback functions implemented

### 5. Platform-Specific Issues
- [ ] Vercel Protection bypass configured
- [ ] Environment variables in correct scope
- [ ] Build-time vs runtime configuration
- [ ] Domain verification status

## Common Issues & Solutions

### Error 401: invalid_client

**Causes:**
1. **Client ID mismatch**: Environment variable doesn't match Google Cloud Console
2. **Redirect URI mismatch**: Callback URL not authorized in Google Console
3. **Environment scope**: Using development credentials in production
4. **Format issues**: Extra spaces, quotes, or characters in credentials

**Resolution Steps:**
1. Verify `GOOGLE_CLIENT_ID` exactly matches Google Cloud Console
2. Check redirect URIs are identical (including parameters)
3. Ensure environment variables are set in correct Vercel environment
4. Test with OAuth Doctor: `node scripts/oauth-doctor.js`

### Error 400: invalid_request (OAuth Policy)

**Causes:**
1. **Debug mode enabled**: NextAuth debug in production
2. **Missing consent parameters**: OAuth compliance requirements
3. **Consent screen issues**: App not published or verified
4. **Custom authorization override**: Conflicting with NextAuth defaults

**Resolution Steps:**
1. Disable debug mode: `debug: false`
2. Add compliance parameters:
   ```typescript
   authorization: {
     params: {
       prompt: "consent",
       access_type: "offline",
       response_type: "code",
       scope: "openid email profile"
     }
   }
   ```
3. Publish OAuth consent screen in Google Cloud Console
4. Remove custom authorization overrides

### Vercel Protection Issues

**Problem**: Staging environment blocked by Vercel Protection

**Solutions:**
1. **Protection Bypass**: Add secret to environment and query parameters
2. **Disable Protection**: Temporarily for OAuth testing
3. **Production Testing**: Use production environment without protection

## Resolution History

### Session: 2025-01-16

**Issue**: OAuth failing on both staging and production
- Staging: Vercel Protection blocking requests
- Production: Google OAuth compliance error

**Actions Taken:**
1. Added Vercel Protection bypass configuration
2. Fixed NextAuth compliance issues:
   - Removed custom authorization override
   - Disabled debug mode in production
   - Added proper OAuth parameters
3. Updated Google redirect URIs with bypass parameters

**Status**: In progress - testing production OAuth

## Prevention Checklist

### Before Deployment
- [ ] Run OAuth Doctor diagnostic
- [ ] Verify environment variables in target environment
- [ ] Test OAuth flow in staging first
- [ ] Check Google Cloud Console configuration
- [ ] Validate NEXTAUTH_URL matches deployment domain

### After Deployment
- [ ] Test complete OAuth flow
- [ ] Verify user creation in database
- [ ] Check error logs for issues
- [ ] Monitor for compliance warnings

## Quick Commands

```bash
# Run OAuth diagnostic
node scripts/oauth-doctor.js

# Check environment variables (Vercel)
vercel env ls production
vercel env ls preview

# Test OAuth configuration
curl -I https://doux.today/api/auth/providers

# Deploy with OAuth changes
git add . && git commit -m "OAuth fixes" && git push origin main
```

## Future Improvements

1. **Automated Testing**: OAuth integration tests in CI/CD
2. **Health Checks**: Periodic OAuth configuration validation
3. **Better Error Handling**: User-friendly OAuth error messages
4. **Documentation**: Team onboarding for OAuth debugging
5. **Monitoring**: OAuth success/failure rate tracking

## Team Notes

- Always test OAuth changes in staging first
- Keep Google Cloud Console credentials secure
- Update this document with new learnings
- Use OAuth Doctor for systematic diagnosis
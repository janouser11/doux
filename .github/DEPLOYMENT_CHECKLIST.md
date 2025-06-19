# Production Deployment Checklist

## Pre-Deployment Verification

Before deploying to production, verify:

- [ ] All tests pass on staging environment
- [ ] Staging has been running stable for at least 30 minutes
- [ ] No critical bugs reported on staging
- [ ] Database migrations completed (if any)
- [ ] Environment variables updated in Vercel (if needed)
- [ ] Team has been notified of upcoming deployment

## Deployment Steps

### Option 1: Main CI/CD Workflow
1. Go to [Actions → Progressive Deployment Pipeline](../actions/workflows/ci.yml)
2. Click "Run workflow" button
3. Select checkbox "Deploy to production?"
4. Click green "Run workflow" button
5. Monitor deployment progress

### Option 2: Dedicated Production Workflow (Recommended)
1. Go to [Actions → Deploy to Production](../actions/workflows/deploy-production.yml)
2. Click "Run workflow" button
3. Type exactly `DEPLOY` in the confirmation field
4. Click green "Run workflow" button
5. Monitor deployment progress

## Post-Deployment Verification

After deployment completes:

- [ ] Check production health: https://doux.today/api/health
- [ ] Test critical user flows
- [ ] Monitor error logs for 5-10 minutes
- [ ] Verify no performance degradation

## Emergency Rollback

If issues are detected after deployment:

1. **Automatic Rollback**: The workflow will automatically rollback if health checks fail
2. **Manual Rollback via Vercel**:
   - Go to [Vercel Dashboard](https://vercel.com)
   - Select the doux project
   - Go to "Deployments" tab
   - Find the previous stable deployment
   - Click "..." menu → "Promote to Production"

## Deployment Schedule

Recommended deployment windows:
- **Best**: Tuesday-Thursday, 10 AM - 4 PM (your timezone)
- **Avoid**: Fridays, weekends, holidays
- **Never**: During high-traffic periods

## Contact for Issues

If deployment issues occur:
- Check GitHub Actions logs first
- Review Vercel deployment logs
- Check application logs in production
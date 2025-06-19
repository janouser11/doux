# Progressive Deployment Pipeline

## Overview

This repository uses a progressive deployment pipeline that automatically promotes code changes from staging to production with quality gates and manual approval requirements.

**Status**: ✅ Progressive deployment is now active!

## 🔐 Production Approval Process

Since this is a private repository with GitHub Pro, we use a **manual workflow trigger** for production deployments:

1. **Push to main** → Auto-deploys to staging
2. **All tests pass** → Production deployment ready notification
3. **Manual trigger** → Deploy to production (requires typing "DEPLOY")

This ensures production deployments only happen when you explicitly choose to deploy!

## Deployment Flow

```
Feature Branch → Main Branch → Staging (Auto) → Production (Manual Trigger)
```

### 1. Feature Development
- Create feature branches from `main`: `npm run git:start-feature my-feature`
- Make changes and commit to your feature branch
- Push changes: `git push origin feature/my-feature`

### 2. Pull Request to Main
- Create PR: `npm run git:create-pr`
- Required checks must pass:
  - Type checking
  - Unit tests
  - Linting and formatting
  - Build verification
- Requires 1 approval from code reviewer

### 3. Staging Deployment (Automatic)
- Merging to `main` triggers automatic staging deployment
- Staging URL: `https://doux-staging.vercel.app`
- Automated tests run against staging:
  - Health checks
  - Integration tests
  - E2E critical path tests
- All tests must pass before production deployment is allowed

### 4. Production Deployment (Manual Trigger)
- After staging validation passes, you'll see a "Production Ready" notification
- Go to [Actions → Deploy to Production](https://github.com/janouser11/doux/actions/workflows/deploy-production.yml)
- Click "Run workflow" and type `DEPLOY` to confirm
- Production URL: `https://doux.today`
- Automatic rollback on deployment failure

## Quality Gates

### Critical (Blocking)
- ✅ Type Check
- ✅ Unit Tests  
- ✅ Lint & Format
- ✅ Build Application
- ✅ Staging Health Check
- ✅ Integration Tests
- ✅ E2E Critical Path

### Non-Critical (Warnings)
- ⚠️ Security Scan
- ⚠️ Performance Tests

## Health Monitoring

The application exposes a health endpoint at `/api/health` that checks:
- Database connectivity
- Claude API configuration
- Environment variables
- Overall system health

## Rollback Procedures

### Automatic Rollback
Production deployments automatically rollback if:
- Health checks fail after deployment
- Critical smoke tests fail
- Application returns error status codes

### Manual Rollback
1. **Vercel Dashboard**: 
   - Go to [Vercel Dashboard](https://vercel.com)
   - Select the doux project
   - Click on deployment to rollback to
   - Click "Promote to Production"

2. **GitHub Actions**:
   - Re-run the last successful workflow
   - This will redeploy the previous version

3. **CLI**:
   ```bash
   vercel rollback --prod
   ```

## Environment Configuration

### Staging Environment
- Auto-deploys from `main` branch
- No approval required
- Full test suite runs

### Production Environment  
- Requires manual approval in GitHub Actions
- Protected by branch protection rules
- Only deploys after staging validation

## Git Workflow Commands

```bash
# Start new feature
npm run git:start-feature my-feature

# Create PR to main (triggers pipeline)
npm run git:create-pr

# Sync feature branch with main
npm run git:sync

# Check workflow status
npm run git:status
```

## Branch Protection

The `main` branch is protected with:
- Required PR reviews (1 approval)
- Required status checks must pass
- No force pushes allowed
- No branch deletion allowed
- Dismiss stale reviews on new commits

## Troubleshooting

### Deployment Stuck
- Check [GitHub Actions](https://github.com/janouser11/doux/actions) for pending approvals
- Verify all required checks passed
- Check Vercel dashboard for deployment logs

### Failed Health Checks
- Review `/api/health` endpoint response
- Check environment variables in Vercel
- Verify database connectivity

### Test Failures
- Review test logs in GitHub Actions
- Run tests locally: `npm run test:ci`
- Check staging environment manually

## Migration from Dev Branch

If you have an existing `dev` branch:
1. Ensure all changes are merged to `main`
2. Delete local dev branch: `git branch -d dev`
3. Delete remote dev branch: `git push origin --delete dev`
4. Update local git config: `git config --unset-all branch.dev.remote`

## Benefits

1. **Faster Deployments**: No manual PR from dev to main
2. **Better Testing**: All tests run on production-like staging
3. **Safer Releases**: Manual approval prevents accidental production deployments
4. **Quick Rollbacks**: Automatic rollback on failures
5. **Clear Pipeline**: Single branch strategy reduces complexity
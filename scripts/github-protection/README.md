# GitHub Branch Protection Management

This directory contains scripts to manage GitHub branch protection rules for the Doux repository.

## Quick Start

```bash
# Make scripts executable
chmod +x *.sh

# Set up branch protection
./setup-protection.sh

# Verify protection is active
./validate-rules.sh

# Generate detailed report
./protection-report.sh
```

## Scripts Overview

### setup-protection.sh
Sets up comprehensive branch protection for both `main` and `dev` branches according to the specifications in CLAUDE.md.

**Main branch protection:**
- Requires PR reviews (dismisses stale reviews)
- Requires status checks: `test-suite`, `build-application`
- Enforces linear history
- Prevents force pushes and deletions
- Enables auto-merge

**Dev branch protection:**
- Requires status check: `test-suite` (non-strict)
- No PR reviews required
- Prevents force pushes and deletions

### validate-rules.sh
Quickly validates that branch protection rules are properly configured. Shows a simple pass/fail status for each rule.

### protection-report.sh
Generates a comprehensive report of all protection settings, including:
- Required status checks
- PR review settings
- Enforcement options
- Repository-wide settings
- List of other branches

### update-checks.sh
Updates the required status checks for a protected branch without modifying other settings.

**Usage:**
```bash
./update-checks.sh <branch> <check1> [check2] [check3] ...

# Examples:
./update-checks.sh main test-suite build-application deploy-preview
./update-checks.sh dev test-suite type-check
```

### emergency-override.sh
Temporarily disables branch protection for emergency operations. 

**Features:**
- Requires confirmation
- Logs all override events
- Automatically restores protection after 30 minutes
- Can be manually restored with `./setup-protection.sh`

⚠️ **Use only in emergencies!** All actions are logged.

## Available CI Status Checks

The following status check names can be used with `update-checks.sh`:

- `test-suite` - Unit and integration tests
- `build-application` - Next.js build verification
- `type-check` - TypeScript compilation
- `security-scan` - npm audit and vulnerability scanning
- `accessibility-test` - WCAG compliance testing
- `performance-test` - Bundle size and performance metrics
- `deploy-preview` - Vercel preview deployment

## Workflow Integration

These scripts integrate with the git workflow commands in package.json:

```bash
# Normal workflow (protection enforced)
npm run git:start-feature my-feature
npm run git:finish-feature
npm run git:create-pr

# If you need to modify protection
cd scripts/github-protection
./update-checks.sh main test-suite build-application type-check
```

## Troubleshooting

**"Not Found" errors:**
- Ensure you're authenticated: `gh auth status`
- Verify repository name: `gh repo view`

**Protection not working:**
- Run `./validate-rules.sh` to check status
- Ensure you have admin access to the repository
- Check GitHub Pro/Team subscription is active

**Can't push to main:**
- This is expected! Use the PR workflow
- Emergency only: `./emergency-override.sh`

## Security Notes

- Admin override is disabled by default
- All emergency overrides are logged
- Protection auto-restores after 30 minutes
- Consider enabling "Require approval from code owners" for additional security
#!/bin/bash
# Setup comprehensive branch protection for Doux repository

set -e

REPO="janouser11/doux"
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "🔒 Setting up GitHub branch protection for $REPO..."

# Check GitHub CLI authentication
if ! gh auth status >/dev/null 2>&1; then
    echo -e "${RED}Error: GitHub CLI not authenticated. Run 'gh auth login' first.${NC}"
    exit 1
fi

# Main branch protection
echo "📌 Configuring main branch protection..."
gh api repos/$REPO/branches/main/protection \
  --method PUT \
  --field enforce_admins=false \
  --field required_status_checks='{"strict":true,"contexts":["test-suite","build-application"]}' \
  --field required_pull_request_reviews='{"dismiss_stale_reviews":true,"require_code_owner_reviews":false,"required_approving_review_count":0}' \
  --field restrictions=null \
  --field allow_force_pushes=false \
  --field allow_deletions=false \
  --field required_linear_history=true \
  --field allow_auto_merge=true \
  >/dev/null 2>&1

echo -e "${GREEN}✓ Main branch protection configured${NC}"

# Dev branch protection
echo "📌 Configuring dev branch protection..."
gh api repos/$REPO/branches/dev/protection \
  --method PUT \
  --field enforce_admins=false \
  --field required_status_checks='{"strict":false,"contexts":["test-suite"]}' \
  --field required_pull_request_reviews=null \
  --field restrictions=null \
  --field allow_force_pushes=false \
  --field allow_deletions=false \
  --field required_linear_history=false \
  >/dev/null 2>&1

echo -e "${GREEN}✓ Dev branch protection configured${NC}"

echo -e "\n${GREEN}✅ Branch protection setup complete!${NC}"
echo "Run './validate-rules.sh' to verify the protection rules."